/// <reference types="vite/client" />

/** The course manifest, written by tools/vite-plugin-course.ts from the YAML files. */
declare module 'virtual:course' {
  const manifest: import('./content/render').Manifest;
  export default manifest;
}
