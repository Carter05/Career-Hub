// Options data hook, ready for later. No free options-chain source is connected yet, so it returns null and the tab says "coming soon".
// To switch on: implement fetchChain() against a free provider, server-side only (key in a Vercel env var), and the tab will render the table.
export type OptionQuote = { strike: number; bid: number | null; ask: number | null; last: number | null; iv: number | null; volume: number | null; openInterest: number | null };
export type OptionsChain = { ticker: string; asOf: string; expiries: { date: string; calls: OptionQuote[]; puts: OptionQuote[] }[]; source: string };

export async function getOptionsChain(ticker: string): Promise<OptionsChain | null> {
  void ticker;
  return null;
}
