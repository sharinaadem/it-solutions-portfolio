/** Files in /public need the base path added by hand when the site is in a subfolder. */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
