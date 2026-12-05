/** Nombres au format français : 1 234 567,8 */
export const nf = (x: number, digits = 0) =>
  x.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })

/** Pourcentage à partir d'une proportion : 0.0099 → « 0,99 % » */
export const pct = (x: number, digits = 2) => `${nf(x * 100, digits)} %`

/** Octets en unités décimales (1 Mo = 10⁶ o), comme dans la présentation. */
export const bytes = (b: number) =>
  b >= 1e9
    ? `${nf(b / 1e9, 2)} Go`
    : b >= 1e6
      ? `${nf(b / 1e6, 1)} Mo`
      : b >= 1e3
        ? `${nf(b / 1e3, 1)} Ko`
        : `${nf(b)} o`

/** 5000000 → « 5 M », 100000 → « 100 k » */
export const short = (n: number) => (n >= 1e6 ? `${nf(n / 1e6)} M` : `${nf(n / 1e3)} k`)
