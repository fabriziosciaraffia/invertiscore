import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: ["class"],
    content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
  		fontFamily: {
  			heading: ['var(--font-heading)', 'Georgia', 'serif'],
  			// 16-dic-2026 (paso 6, segunda parte, decisión de Fabrizio): los títulos de la app van en Inter; `font-heading` queda para la marca, la landing y el informe.
  			ui: ['var(--font-ui)', 'Inter', 'system-ui', 'sans-serif'],
  			body: ['var(--font-body)', '-apple-system', 'sans-serif'],
  			mono: ['var(--font-mono)', 'monospace'],
  			// Aliases para Fase 2+ (apuntan a las mismas variables CSS):
  			serif: ['var(--font-heading)', 'Georgia', 'serif'],
  			sans: ['var(--font-body)', '-apple-system', 'sans-serif'],
  		},
  		colors: {
  			// ─── Capa 1 cromática (skill franco-design-system) ───
  			ink: {
  				100: 'var(--ink-100)',
  				200: 'var(--ink-200)',
  				300: 'var(--ink-300)',
  				400: 'var(--ink-400)',
  				500: 'var(--ink-500)',
  				600: 'var(--ink-600)',
  				700: 'var(--ink-700)',
  				800: 'var(--ink-800)',
  				900: 'var(--ink-900)',
  			},
  			signal: {
  				red: 'var(--signal-red)',
  			},
  			franco: {
  				bg: 'var(--franco-bg)',
  				card: 'var(--franco-card)',
  				elevated: 'var(--franco-elevated)',
  				text: 'var(--franco-text)',
  				'text-secondary': 'var(--franco-text-secondary)',
  				'text-muted': 'var(--franco-text-muted)',
  				border: 'var(--franco-border)',
  				'border-hover': 'var(--franco-border-hover)',
  				'border-strong': 'var(--franco-border-strong)',
  				'input-bg': 'var(--franco-input-bg)',
  				red: '#C8323C',
  			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		},
  		keyframes: {
  			fadeIn: {
  				'0%': { opacity: '0', transform: 'translateY(6px)' },
  				'100%': { opacity: '1', transform: 'translateY(0)' },
  			},
  		},
  		animation: {
  			fadeIn: 'fadeIn 0.4s ease-out forwards',
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
