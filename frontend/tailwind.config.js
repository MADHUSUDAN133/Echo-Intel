/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "var(--bg-primary)",
          secondary: "var(--bg-secondary)",
          surface: "var(--bg-surface)",
          elevated: "var(--bg-elevated)",
        },
        border: {
          subtle: "var(--border-subtle)",
          strong: "var(--border-strong)",
        },
        text: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
        },
        accent: {
          cyan: "var(--accent-cyan)",
          "cyan-dim": "var(--accent-cyan-dim)",
          amber: "var(--accent-amber)",
          "amber-dim": "var(--accent-amber-dim)",
        },
        status: {
          success: "var(--status-success)",
          danger: "var(--status-danger)",
          warning: "var(--status-warning)",
        },
      },
      fontFamily: {
        sans: ['"Lora"', "Georgia", '"Times New Roman"', "serif"],
        display: ['"Lora"', "Georgia", '"Times New Roman"', "serif"],
        mono: ['"Lora"', "Georgia", '"Times New Roman"', "serif"],
      },
      borderRadius: {
        sm: "2px",
        DEFAULT: "4px",
        md: "4px",
        lg: "6px",
      },
    },
  },
  plugins: [],
};
