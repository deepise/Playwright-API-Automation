/** Placeholder for commands delivered in a later build phase. */
export function notYetImplemented(command: string, phase: number): never {
  console.error(`"${command}" arrives in Phase ${phase} of the framework build. Nothing was done.`);
  process.exit(1);
}
