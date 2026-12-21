// The webpack fallback needs PostCSS; Turbopack keeps its existing Tailwind loader.
const config = { plugins: { "@tailwindcss/postcss": {} } };

export default config;
