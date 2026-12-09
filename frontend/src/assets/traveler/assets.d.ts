declare module '*.geojson?raw' { const text: string; export default text; }
declare module '*.svg' { const url: string; export default url; }
declare module '*airports.json' { const airports: import('../../components/traveler/geography').Airport[]; export default airports; }
