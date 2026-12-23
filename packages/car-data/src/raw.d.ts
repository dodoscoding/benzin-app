// Vitest hands over a file's text when its path ends in ?raw.
declare module '*?raw' {
  const text: string;
  export default text;
}
