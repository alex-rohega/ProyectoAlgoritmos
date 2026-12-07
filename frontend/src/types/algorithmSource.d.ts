declare module "virtual:traveler-algorithm-sources" {
  const sources: Record<
    import("./traveler").AlgorithmId,
    { name: string; content: string }[]
  >;
  export default sources;
}
