module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        background: '#111214',
        surface: '#1a1b1e',
        'surface-2': '#222327',
        border: '#2a2b30',
        accent: '#3b82f6',
        'accent-light': '#60a5fa',
        text: '#e4e6ea',
        'text-muted': '#959aa3',
        'text-dim': '#6b7280',
        success: '#34d399',
        warning: '#fbbf24',
        danger: '#ef4444'
      },
      boxShadow: {
        accent: '0 4px 24px rgba(59, 130, 246, 0.25), 0 2px 8px rgba(59, 130, 246, 0.25)'
      },
      borderRadius: {
        '2xl': '20px',
        xl: '16px'
      },
      fontFamily: {
        sans: ['Inter', 'SF Pro Text', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'system-ui', 'sans-serif'],
        myanmar: ['Noto Sans Myanmar', 'Inter', 'sans-serif']
      }
    }
  },
  plugins: []
};
