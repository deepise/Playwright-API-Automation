/**
 * Argument parsing that works the same from every shell.
 *
 * Windows PowerShell 5.1 drops the bare "--" in `npm run x -- <args>`. npm then keeps the --flags for
 * itself: it sets npm_config_<flag>=true and passes the flags' VALUES on as plain arguments, e.g.
 *   npm run generate -- users --endpoint "POST /x" --uncovered
 *   -> argv: users "POST /x"     env: npm_config_endpoint=true, npm_config_uncovered=true
 * parseCliArgs() puts them back. A flag npm knows itself (e.g. --diff) keeps its value in the env var.
 * Leftover arguments are an error, never silently ignored.
 */
import { parseArgs } from 'node:util';

type Spec = Record<string, { type: 'string' | 'boolean'; multiple?: boolean }>;
type Values<S extends Spec> = {
  [K in keyof S]?: S[K]['type'] extends 'boolean' ? boolean : S[K]['multiple'] extends true ? string[] : string;
};

/**
 * @param positionalCount how many plain arguments the command takes (e.g. 1 = the module)
 */
export function parseCliArgs<S extends Spec>(options: S, positionalCount: number): { values: Values<S>; positionals: string[] } {
  const parsed = parseArgs({ allowPositionals: true, options: options as never, strict: true });
  const values = { ...(parsed.values as Record<string, unknown>) };
  const positionals = [...parsed.positionals];
  const extra = positionals.splice(positionalCount);

  for (const [name, def] of Object.entries(options)) {
    const env = process.env[`npm_config_${name.replace(/-/g, '_')}`];
    if (env === undefined || values[name] !== undefined) continue;
    if (def.type === 'boolean') {
      values[name] = env !== 'false' && env !== '';
      continue;
    }
    // npm keeps "true" (one per occurrence, newline-separated) and passes the values as plain args.
    const fromEnv = env.split(/\r?\n/).filter((v) => v && v !== 'true');
    const count = env.split(/\r?\n/).filter((v) => v === 'true').length;
    const recovered = [...fromEnv, ...extra.splice(0, count)];
    if (recovered.length) values[name] = def.multiple ? recovered : recovered[0];
  }

  if (extra.length) {
    throw new Error(
      `unexpected argument(s): ${extra.map((a) => JSON.stringify(a)).join(' ')}. ` +
        'On Windows PowerShell 5.1 write "npm run <x> -- -- <args>", or run "npx tsx scripts/<x>.ts <args>".',
    );
  }
  return { values: values as Values<S>, positionals };
}
