// The game's type-only imports reach the icon component, which imports SVG text (a Vite feature)
declare module '*?raw' {
  const text: string
  export default text
}
