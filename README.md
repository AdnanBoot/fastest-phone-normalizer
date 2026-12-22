# Fastest Phone Normalizer

[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/AdnanBoot/fastest-phone-normalizer/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/AdnanBoot/fastest-phone-normalizer/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

A Node.js 22 program that normalizes messy international phone numbers to
E.164 — built for the [Fastest Phone Normalizer](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
bounty on [make.fun](https://make.fun).

## How it works

`main.ts` is a one-line import of `main.mjs`, where the whole program lives:
keeping the logic out of `main.ts` avoids the per-start type-stripping cost
on the entrypoint file. The program makes a single pass over the input bytes
— no strings, no regex, no per-line allocation:

1. **Extension tail** — the first letter or `#` starts a tail that must be a
   valid extension (`x`, `ext`, `ext.`, `extension`, `#` + 1–6 digits), else
   the line is `INVALID`.
2. **Characters** — digits, one leading `+`, and noise (space, tab, `-`, `.`,
   `/`, `(`, `)`) only; anything else is `INVALID`.
3. **Prefix** — `+`, `00`, or `011` names an international number; a bare
   trunk `0` is `INVALID`; exactly ten digits starting 2–9 is a North
   American number.
4. **Calling code** — matched against a table of 46 codes via a 1331-entry
   lookup keyed on the first three digits (no code is a prefix of another).
5. **Trunk** — one `0` dropped where the table gives a trunk prefix.
6. **National number** — length must be one of the table's allowed lengths;
   no leading `0` except under +39 (Italy); under +1 the first digit is 2–9.

## Running it

The grader hands the program one case at a time: it reads
`/input/<id>.in` (or `$MAKEFUN_INPUT_DIR`) and writes `/output/<id>.out`
(or `$MAKEFUN_OUTPUT_DIR`), one answer line per input line.

## Local verification

All 4 public examples pass with zero mismatches (5 + 83 + 276 + 52,000
lines), plus 153 hand-computed edge cases in both LF and CR LF form
(US, UK, ID +62 — not in the table, so `INVALID` — extensions, trunk
zeros, Italy's kept `0`, NANP ten-digit rule, bad prefixes). The 52,000-line
practice test runs in ~0.2 s locally, well inside the 1.9 s cap.

## License

MIT — see [LICENSE](LICENSE).
