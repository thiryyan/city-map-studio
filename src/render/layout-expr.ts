/* City Map Studio — Expressions de mise en page (#140) : compilateur et évaluateur, purs (sans document ni dessin).
 * Grammaire : nombres (`0.36`, `0.36U` pour `0.36*U`), variables et chemins (`map.y`, `rects.0.h`), mots entre apostrophes,
 * + − * / ( ), `min()`, `max()`, < <= > >= == !=, `&&`, `||`, `!`, `c ? a : b`. Évaluation de gauche à droite, une opération
 * à la fois : les arrondis sont ceux du même calcul écrit en TypeScript. Une erreur de syntaxe lève une `Error` qui cite l'expression. */
export type Value = number | string;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Scope = Record<string, any>;
type Fn = (s: Scope) => Value;

const TOKEN = /\s*(?:(\d+\.?\d*|\.\d+)|([A-Za-z_]\w*(?:\.\w+)*)|'([^']*)'|(<=|>=|==|!=|&&|\|\||[-+*/(),?:<>!]))/y;
type Tok = {t: 'n' | 'i' | 's' | 'o'; v: string};
function tokens(src: string): Tok[] {
  const out: Tok[] = []; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length && /\S/.test(src.slice(TOKEN.lastIndex))) {
    const at = TOKEN.lastIndex, m = TOKEN.exec(src);
    if (!m) throw new Error(`Expression « ${src} » : caractère inattendu en position ${at + (src.slice(at).match(/^\s*/)?.[0].length ?? 0)}`);
    if (m[1] !== undefined) { out.push({t: 'n', v: m[1]}); if (/[A-Za-z_(]/.test(src[TOKEN.lastIndex] ?? '')) out.push({t: 'o', v: '*'}); }   // 0.36U, 2m, 2(…)
    else if (m[2] !== undefined) out.push({t: 'i', v: m[2]});
    else if (m[3] !== undefined) out.push({t: 's', v: m[3]});
    else out.push({t: 'o', v: m[4]});
  }
  return out;
}
const BIN: string[][] = [['||'], ['&&'], ['==', '!=', '<', '<=', '>', '>='], ['+', '-'], ['*', '/']];
/** Opération binaire en clôture : l'opérateur est choisi une fois, à la compilation */
const apply = (op: string, a: Fn, b: Fn): Fn => {
  switch (op) {
    case '+': return s => (a(s) as number) + (b(s) as number);
    case '-': return s => (a(s) as number) - (b(s) as number);
    case '*': return s => (a(s) as number) * (b(s) as number);
    case '/': return s => (a(s) as number) / (b(s) as number);
    case '<': return s => +(a(s) < b(s)); case '<=': return s => +(a(s) <= b(s));
    case '>': return s => +(a(s) > b(s)); case '>=': return s => +(a(s) >= b(s));
    case '==': return s => +(a(s) === b(s)); case '!=': return s => +(a(s) !== b(s));
    case '&&': return s => +(!!a(s) && !!b(s)); default: return s => +(!!a(s) || !!b(s));
  }
};
const FUNCS: Record<string, (...a: number[]) => number> = {min: Math.min, max: Math.max};

function parse(src: string): Fn {
  const T = tokens(src); let i = 0;
  const fail = (why: string): never => { throw new Error(`Expression « ${src} » : ${why}`); };
  const peek = () => T[i], eat = (v?: string) => { const t = T[i++]; if (!t || (v !== undefined && t.v !== v)) fail(v ? `« ${v} » attendu` : 'fin inattendue'); return t; };
  const isOp = (v: string) => T[i]?.t === 'o' && T[i].v === v;
  function ternary(): Fn {
    const c = binary(0);
    if (!isOp('?')) return c;
    i++; const a = ternary(); eat(':'); const b = ternary();
    return s => c(s) ? a(s) : b(s);
  }
  function binary(level: number): Fn {
    if (level === BIN.length) return unary();
    let left = binary(level + 1);
    while (T[i]?.t === 'o' && BIN[level].includes(T[i].v)) { const op = T[i++].v; left = apply(op, left, binary(level + 1)); }
    return left;
  }
  function unary(): Fn {
    if (isOp('-')) { i++; const a = unary(); return s => -(a(s) as number); }
    if (isOp('!')) { i++; const a = unary(); return s => +!a(s); }
    return primary();
  }
  function primary(): Fn {
    const t = eat();
    if (t.t === 'n') { const n = parseFloat(t.v); return () => n; }
    if (t.t === 's') { const v = t.v; return () => v; }
    if (t.t === 'i') {
      if (isOp('(')) {   // fonction : min, max
        const f = FUNCS[t.v] ?? fail(`fonction « ${t.v} » inconnue`); i++;
        const args: Fn[] = [ternary()]; while (isOp(',')) { i++; args.push(ternary()); } eat(')');
        return s => f(...args.map(a => a(s) as number));
      }
      const path = t.v.split('.');
      if (path.length === 1) { const k = path[0]; return s => s[k]; }
      return s => { let v: unknown = s; for (const k of path) v = (v as Scope | undefined)?.[k]; return v as Value; };
    }
    if (t.v === '(') { const e = ternary(); eat(')'); return e; }
    return fail(`« ${t.v} » inattendu`);
  }
  const f = ternary();
  if (peek()) fail(`« ${peek().v} » inattendu`);
  return f;
}
const cache = new Map<string, Fn>();
/** Compile une expression (mise en cache) ; une erreur de syntaxe lève une `Error` */
export function compile(src: string): (s: Scope) => Value {
  let f = cache.get(src); if (!f) { f = parse(src); cache.set(src, f); } return f;
}
/** Évalue une expression (ou renvoie un nombre tel quel) dans la portée donnée */
export const evaluate = (e: string | number, s: Scope): Value => typeof e === 'number' ? e : compile(e)(s);
