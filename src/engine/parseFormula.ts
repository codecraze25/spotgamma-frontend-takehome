import { expandRange, isValidCellId } from './cellId';
import type { CellId } from '../types/spreadsheet';

// ---------- AST types ----------
export type ASTNode =
  | { kind: 'number'; value: number }
  | { kind: 'cellRef'; id: CellId }
  | { kind: 'range'; ids: CellId[] }
  | { kind: 'binop'; op: '+' | '-' | '*' | '/'; left: ASTNode; right: ASTNode }
  | { kind: 'unary'; op: '-'; operand: ASTNode }
  | { kind: 'fn'; name: string; args: ASTNode[] };

// ---------- Tokenizer ----------
type Token =
  | { type: 'NUMBER'; value: number }
  | { type: 'CELLREF'; id: string }
  | { type: 'RANGE'; from: string; to: string }
  | { type: 'IDENT'; name: string }
  | { type: 'OP'; ch: string }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' }
  | { type: 'COMMA' }
  | { type: 'COLON' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) { i++; continue; }

    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] ?? ''))) {
      let num = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) num += expr[i++];
      tokens.push({ type: 'NUMBER', value: parseFloat(num) });
      continue;
    }

    if (/[A-Za-z]/.test(ch)) {
      let word = '';
      while (i < expr.length && /[A-Za-z0-9]/.test(expr[i])) word += expr[i++];
      const upper = word.toUpperCase();
      // peek for colon (range)
      if (isValidCellId(upper) && expr[i] === ':') {
        i++; // skip colon
        let word2 = '';
        while (i < expr.length && /[A-Za-z0-9]/.test(expr[i])) word2 += expr[i++];
        tokens.push({ type: 'RANGE', from: upper, to: word2.toUpperCase() });
      } else if (isValidCellId(upper)) {
        tokens.push({ type: 'CELLREF', id: upper });
      } else {
        tokens.push({ type: 'IDENT', name: upper });
      }
      continue;
    }

    if (ch === '(') { tokens.push({ type: 'LPAREN' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RPAREN' }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'COMMA' }); i++; continue; }
    if (ch === ':') { tokens.push({ type: 'COLON' }); i++; continue; }
    if ('+-*/'.includes(ch)) { tokens.push({ type: 'OP', ch }); i++; continue; }

    throw new Error(`Unexpected character: ${ch}`);
  }

  return tokens;
}

// ---------- Parser ----------
class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    const t = this.tokens[this.pos++];
    if (!t) throw new Error('Unexpected end of expression');
    return t;
  }

  private match(type: Token['type']): boolean {
    return this.peek()?.type === type;
  }

  parse(): ASTNode {
    const node = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error('Unexpected token after expression');
    }
    return node;
  }

  private isOp(ch: string): boolean {
    const t = this.peek();
    return t?.type === 'OP' && (t as { type: 'OP'; ch: string }).ch === ch;
  }

  private parseAddSub(): ASTNode {
    let left = this.parseMulDiv();
    while (this.isOp('+') || this.isOp('-')) {
      const op = (this.consume() as { type: 'OP'; ch: string }).ch as '+' | '-';
      const right = this.parseMulDiv();
      left = { kind: 'binop', op, left, right };
    }
    return left;
  }

  private parseMulDiv(): ASTNode {
    let left = this.parseUnary();
    while (this.isOp('*') || this.isOp('/')) {
      const op = (this.consume() as { type: 'OP'; ch: string }).ch as '*' | '/';
      const right = this.parseUnary();
      left = { kind: 'binop', op, left, right };
    }
    return left;
  }

  private parseUnary(): ASTNode {
    if (this.isOp('-')) {
      this.consume();
      return { kind: 'unary', op: '-', operand: this.parseUnary() };
    }
    if (this.isOp('+')) {
      this.consume();
      return this.parseUnary();
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ASTNode {
    const t = this.peek();
    if (!t) throw new Error('Expected expression');

    if (t.type === 'NUMBER') {
      this.consume();
      return { kind: 'number', value: t.value };
    }

    if (t.type === 'CELLREF') {
      this.consume();
      return { kind: 'cellRef', id: t.id };
    }

    if (t.type === 'RANGE') {
      this.consume();
      return { kind: 'range', ids: expandRange(t.from, t.to) };
    }

    if (t.type === 'IDENT') {
      const name = t.name;
      this.consume();
      if (!this.match('LPAREN')) throw new Error(`Expected '(' after function ${name}`);
      this.consume(); // LPAREN
      const args: ASTNode[] = [];
      while (!this.match('RPAREN')) {
        args.push(this.parseAddSub());
        if (this.match('COMMA')) this.consume();
      }
      this.consume(); // RPAREN
      return { kind: 'fn', name, args };
    }

    if (t.type === 'LPAREN') {
      this.consume();
      const inner = this.parseAddSub();
      if (!this.match('RPAREN')) throw new Error("Expected ')'");
      this.consume();
      return inner;
    }

    throw new Error(`Unexpected token: ${JSON.stringify(t)}`);
  }
}

export function parseFormula(raw: string): ASTNode {
  // raw starts with '=' — strip it
  const expr = raw.startsWith('=') ? raw.slice(1) : raw;
  const tokens = tokenize(expr.trim());
  return new Parser(tokens).parse();
}

/** Extract all cell IDs referenced in an AST */
export function extractDeps(node: ASTNode): CellId[] {
  const ids = new Set<CellId>();
  function walk(n: ASTNode) {
    if (n.kind === 'cellRef') { ids.add(n.id); return; }
    if (n.kind === 'range') { n.ids.forEach(id => ids.add(id)); return; }
    if (n.kind === 'binop') { walk(n.left); walk(n.right); return; }
    if (n.kind === 'unary') { walk(n.operand); return; }
    if (n.kind === 'fn') { n.args.forEach(walk); return; }
  }
  walk(node);
  return [...ids];
}
