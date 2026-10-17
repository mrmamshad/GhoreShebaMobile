/**
 * Ambient types for third-party modules that don't ship their own
 * TypeScript definitions. Kept intentionally narrow — only the surface
 * we actually call from application code.
 */

declare module 'react-native-html-to-pdf' {
  export interface RNHTMLtoPDFOptions {
    html: string;
    fileName?: string;
    /** Target directory. `Documents` is the safe cross-platform default. */
    directory?: 'Documents' | 'default' | string;
    /** Page dimensions in points. */
    height?: number;
    width?: number;
    /** Base padding (points) applied by the underlying WebView. */
    padding?: number;
    /** Return a base64 payload as well as writing the file. */
    base64?: boolean;
  }

  export interface RNHTMLtoPDFResponse {
    filePath?: string;
    base64?: string;
  }

  const RNHTMLtoPDF: {
    convert(options: RNHTMLtoPDFOptions): Promise<RNHTMLtoPDFResponse>;
  };

  export default RNHTMLtoPDF;
}
