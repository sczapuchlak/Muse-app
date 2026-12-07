// Web components referenced only for types import CSS; native never bundles them.
declare module '*.css';
// Node's and the DOM's lib typings disagree on getRandomValues' generic; shared web code (lib/books/up-next.ts) uses the
// DOM form. This overload only affects native type-checking.
interface Crypto { getRandomValues<T extends ArrayBufferView | null>(array: T): T }
