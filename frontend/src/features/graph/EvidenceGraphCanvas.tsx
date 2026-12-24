import React, { useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { X } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import type { GraphNodeData, IncidentGraph } from "@/types/echointel";

const NODE_COLORS: Record<string, { border: string; badge: "cyan" | "amber" | "success" | "danger" | "neutral" }> = {
  Incident: { border: "border-[#22d3ee]", badge: "cyan" },
  Post: { border: "border-white/50", badge: "neutral" },
  Media: { border: "border-[#22d3ee]/70", badge: "cyan" },
  Claim: { border: "border-[#f59e0b]/80", badge: "amber" },
  Mutation: { border: "border-[#ef4444]", badge: "danger" },
  Evidence: { border: "border-[#10b981]/80", badge: "success" },
  Source: { border: "border-neutral-500", badge: "neutral" },
};

const MosaicNode: React.FC<NodeProps> = ({ data }) => {
  const nodeData = data as unknown as {
    nodeType: string;
    label: string;
    selected?: boolean;
  };
  const style = NODE_COLORS[nodeData.nodeType] ?? NODE_COLORS.Post;
  return (
    <div
      className={`min-w-[168px] max-w-[220px] rounded border bg-bg-surface px-3 py-2 shadow-sm transition-colors ${style.border} ${
        nodeData.selected ? "ring-2 ring-[#22d3ee]" : ""
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-[#22d3ee]" />
      <div className="flex items-center justify-between gap-2">
        <Badge tone={style.badge}>{nodeData.nodeType}</Badge>
      </div>
      <div className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-white">
        {nodeData.label}
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-[#22d3ee]" />
    </div>
  );
};

const nodeTypes = { mosaicNode: MosaicNode };

const COLUMN_ORDER: Record<string, number> = {
  Source: 0,
  Post: 1,
  Media: 2,
  Claim: 2,
  Mutation: 3,
  Evidence: 3,
  Incident: 4,
};

interface EvidenceGraphCanvasProps {
  graph: IncidentGraph;
  heightClass?: string;
}

type EdgeFilterGroup = "ALL" | "SUPPORTS" | "CONTRADICTS" | "SIMILAR_TO" | "EXPRESSES";

export const EvidenceGraphCanvas: React.FC<EvidenceGraphCanvasProps> = ({
  graph,
  heightClass = "h-[520px]",
}) => {
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);
  const [edgeFilter, setEdgeFilter] = useState<EdgeFilterGroup>("ALL");

  const { nodes, edges } = useMemo(() => {
    const columnBuckets: Record<number, GraphNodeData[]> = {};
    for (const n of graph.nodes) {
      const col = COLUMN_ORDER[n.node_type] ?? 2;
      if (!columnBuckets[col]) columnBuckets[col] = [];
      columnBuckets[col].push(n);
    }

    const rfNodes: Node[] = [];
    const MAX_PER_COL = 5;
    let xOffset = 30;
    const sortedCols = Object.keys(columnBuckets)
      .map(Number)
      .sort((a, b) => a - b);

    for (const col of sortedCols) {
      const items = columnBuckets[col];
      const subCols = Math.max(1, Math.ceil(items.length / MAX_PER_COL));
      items.forEach((item, idx) => {
        const subCol = Math.floor(idx / MAX_PER_COL);
        const row = idx % MAX_PER_COL;
        rfNodes.push({
          id: item.id,
          type: "mosaicNode",
          position: { x: xOffset + subCol * 250, y: row * 112 + 30 },
          data: {
            nodeType: item.node_type,
            label: item.label,
            selected: selectedNode?.id === item.id,
            raw: item,
          },
        });
      });
      xOffset += subCols * 265;
    }

    const rfEdges: Edge[] = graph.edges
      .filter((e) => {
        if (edgeFilter === "ALL") return true;
        if (edgeFilter === "SUPPORTS") return e.edge_type === "SUPPORTS";
        if (edgeFilter === "CONTRADICTS")
          return e.edge_type === "CONTRADICTS" || e.edge_type === "MUTATES";
        if (edgeFilter === "SIMILAR_TO") return e.edge_type === "SIMILAR_TO";
        return e.edge_type === "EXPRESSES" || e.edge_type === "OBSERVED_BEFORE" || e.edge_type === "CONTAINS" || e.edge_type === "ASSOCIATED_WITH";
      })
      .map((e) => {
        const isContra = e.edge_type === "CONTRADICTS" || e.edge_type === "MUTATES";
        const isSupport = e.edge_type === "SUPPORTS";
        const isLineage = e.edge_type === "SIMILAR_TO";
        const isExpr = e.edge_type === "EXPRESSES" || e.edge_type === "OBSERVED_BEFORE";
        const stroke = isContra
          ? "#ef4444"
          : isSupport
          ? "#10b981"
          : isLineage
          ? "#22d3ee"
          : isExpr
          ? "#f59e0b"
          : "#94a3b8";
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.edge_type,
          style: { stroke, strokeWidth: isContra || isSupport || isLineage ? 1.9 : 1.25 },
          labelStyle: { fill: "#e5e5e5", fontSize: 10, fontFamily: '"Lora", Georgia, serif' },
          labelBgStyle: { fill: "#050505", fillOpacity: 0.9 },
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 14, height: 14 },
        };
      });

    return { nodes: rfNodes, edges: rfEdges };
  }, [graph, selectedNode, edgeFilter]);

  return (
    <div className="space-y-3">
      {/* Interactive Multi-Color Contrast Legend & Edge Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-subtle bg-bg-primary px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: "ALL EDGES", dot: "bg-white" },
              { id: "SUPPORTS", label: "SUPPORTS", dot: "bg-[#10b981]" },
              { id: "SIMILAR_TO", label: "SIMILAR_TO", dot: "bg-[#22d3ee]" },
              { id: "EXPRESSES", label: "STRUCTURAL / EXPRESSES", dot: "bg-[#f59e0b]" },
              { id: "CONTRADICTS", label: "CONTRADICTS / MUTATES", dot: "bg-[#ef4444]" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setEdgeFilter(item.id)}
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 transition-colors ${
                edgeFilter === item.id
                  ? "border-white bg-white/10 text-white"
                  : "border-border-subtle text-text-muted hover:text-white"
              }`}
            >
              <span className={`inline-block h-2 w-2 rounded-full ${item.dot}`} />
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-text-muted">
          {edges.length} / {graph.edges.length} EDGES VISIBLE
        </span>
      </div>

      <div className="relative flex flex-col gap-3 lg:flex-row">
        <div className={`w-full rounded border border-border-subtle bg-bg-primary ${heightClass}`}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.35}
            maxZoom={1.6}
            onNodeClick={(_evt, node) => {
              const raw = (node.data as { raw?: GraphNodeData }).raw;
              if (raw) setSelectedNode(raw);
            }}
          >
            <Background color="#262626" gap={24} size={1} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>

        {selectedNode && (
          <aside className="w-full shrink-0 rounded border border-border-strong bg-bg-secondary p-4 lg:w-80">
            <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-2.5">
              <div>
                <Badge tone={(NODE_COLORS[selectedNode.node_type] ?? NODE_COLORS.Post).badge}>
                  {selectedNode.node_type}
                </Badge>
                <h4 className="mt-1.5 text-sm font-bold text-white">{selectedNode.label}</h4>
                <p className="mt-0.5 font-mono-data text-[11px] text-text-muted break-all">
                  {selectedNode.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                aria-label="Close provenance panel"
                className="rounded p-1 text-text-secondary hover:bg-bg-elevated hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                PROVENANCE &amp; METADATA
              </div>
              <pre className="max-h-72 overflow-auto rounded border border-border-subtle bg-bg-primary p-2.5 font-mono-data text-[11px] leading-relaxed text-text-secondary whitespace-pre-wrap">
                {JSON.stringify(selectedNode.data, null, 2)}
              </pre>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
