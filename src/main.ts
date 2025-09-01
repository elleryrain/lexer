import { AstNamespace } from "./ast.types";

type TokenType =
  | "PROGRAM"
  | "VARIABLES"
  | "REAL"
  | "INTEGER"
  | "LOOP"
  | "FROM"
  | "TO"
  | "DO"
  | "OUTPUT"
  | "END"
  | "SEMICOLON"
  | "COMMA"
  | "COLON"
  | "ASSIGN"
  | "MULT"
  | "NUMBER"
  | "IDENTIFIER"
  | "DOT"
  | "EOF"
  | "WHITESPACE"
  | "UNKNOWN"
  | "OPERATOR";

interface Token {
  value: string;
  type: TokenType;
  line: number;
  column: number;
}

interface SymbolTableEntry {
  name: string;
  varType: "REAL" | "INTEGER";
}

let tokens: Token[] = [];
let currentTokenIndex: number = 0;
const symbolTable: Map<string, SymbolTableEntry> = new Map();

const tokenTypes: { [key: string]: TokenType } = {
  программа: "PROGRAM",
  переменные: "VARIABLES",
  вещественные: "REAL",
  целые: "INTEGER",
  цикл: "LOOP",
  от: "FROM",
  до: "TO",
  выполнить: "DO",
  вывод: "OUTPUT",
  конец: "END",
  ";": "SEMICOLON",
  ",": "COMMA",
  ":": "COLON",
  "=": "ASSIGN",
  "*": "MULT",
  ".": "DOT",
};

function lexer(program: string): void {
  tokens = [];
  let pos = 0;
  let line = 1;
  let column = 1;

  const tokenSpec: [TokenType, RegExp][] = [
    ["PROGRAM", /^программа\b/],
    ["VARIABLES", /^переменные\b/],
    ["REAL", /^вещественные\b/],
    ["INTEGER", /^целые\b/],
    ["LOOP", /^цикл\b/],
    ["FROM", /^от\b/],
    ["TO", /^до\b/],
    ["DO", /^выполнить\b/],
    ["OUTPUT", /^вывод\b/],
    ["END", /^конец\b/],
    ["SEMICOLON", /^;/],
    ["COMMA", /^,/],
    ["COLON", /^:/],
    ["ASSIGN", /^=/],
    ["MULT", /^\*/],
    ["NUMBER", /^\d+(\.\d+)?/],
    ["IDENTIFIER", /^[a-zA-Zа-яА-Я][a-zA-Zа-яА-Я0-9]*/],
    ["DOT", /^\./],
    ["WHITESPACE", /^\s+/],
    ["UNKNOWN", /^./],
  ];

  while (pos < program.length) {
    let match: RegExpExecArray | null = null;
    let matchedType: TokenType | null = null;

    for (const [type, regex] of tokenSpec) {
      match = regex.exec(program.slice(pos));
      if (match) {
        matchedType = type;
        break;
      }
    }

    if (!match || !matchedType) {
      throw new Error(
        `Лексическая ошибка: неизвестный символ '${program[pos]}' в строке ${line}, столбец ${column}`
      );
    }

    const value = match[0];
    if (matchedType !== "WHITESPACE") {
      if (
        matchedType === "NUMBER" ||
        (matchedType === "IDENTIFIER" && !tokenTypes[value])
      ) {
        tokens.push({ value, type: matchedType, line, column });
      } else {
        tokens.push({
          value,
          type: tokenTypes[value] || matchedType,
          line,
          column,
        });
      }
    }

    const lines = value.split("\n");
    if (lines.length > 1) {
      line += lines.length - 1;
      column = value.length - value.lastIndexOf("\n") - 1;
    } else {
      column += value.length;
    }
    pos += value.length;
  }
  tokens.push({ value: "", type: "EOF", line, column });
}

function currentToken(): Token {
  return (
    currentTokenIndex < tokens.length
      ? tokens[currentTokenIndex]
      : { value: "", type: "EOF", line: 0, column: 0 }
  ) as Token;
}

function nextToken(): void {
  currentTokenIndex++;
}

function match(expectedType: TokenType): void {
  const token = currentToken();
  if (token.type === expectedType) {
    nextToken();
  } else {
    throw new Error(
      `Синтаксическая ошибка в строке ${token.line}, столбец ${token.column}: ожидался ${expectedType}, получен ${token.type} ('${token.value}')`
    );
  }
}

function checkIdentifier(id: string, line: number, column: number): void {
  if (!symbolTable.has(id)) {
    throw new Error(
      `Семантическая ошибка в строке ${line}, столбец ${column}: неописанный идентификатор '${id}'`
    );
  }
}

function addToSymbolTable(
  id: string,
  varType: "REAL" | "INTEGER",
  line: number,
  column: number
): void {
  if (symbolTable.has(id)) {
    throw new Error(
      `Семантическая ошибка в строке ${line}, столбец ${column}: повторное объявление идентификатора '${id}'`
    );
  }
  symbolTable.set(id, { name: id, varType });
}

function parseProgram(): AstNamespace.ProgramNode {
  match("PROGRAM");
  const programName = currentToken().value;
  match("IDENTIFIER");
  match("SEMICOLON");
  const variables = parseVariables();
  const statements = parseStatements();
  match("END");
  match("DOT");
  match("EOF");
  return {
    type: "Program",
    name: programName,
    variables,
    statements,
  };
}

function parseVariables(): AstNamespace.VariableNode[] {
  const variables: AstNamespace.VariableNode[] = [];
  if (currentToken().type === "VARIABLES") {
    match("VARIABLES");
    while (currentToken().type === "IDENTIFIER") {
      variables.push(...parseVarList());
    }
    match("SEMICOLON");
  }
  return variables;
}

function parseVarList(): AstNamespace.VariableNode[] {
  const variables: AstNamespace.VariableNode[] = [];
  const identifiers: { name: string; line: number; column: number }[] = [];

  const token = currentToken();
  identifiers.push({
    name: token.value,
    line: token.line,
    column: token.column,
  });
  match("IDENTIFIER");
  while (currentToken().type === "COMMA") {
    match("COMMA");
    const nextToken = currentToken();
    identifiers.push({
      name: nextToken.value,
      line: nextToken.line,
      column: nextToken.column,
    });
    match("IDENTIFIER");
  }

  match("COLON");
  const varType = currentToken().type;
  if (["REAL", "INTEGER"].includes(varType)) {
    nextToken();
    identifiers.forEach(({ name, line, column }) => {
      addToSymbolTable(name, varType as "REAL" | "INTEGER", line, column);
      variables.push({
        type: "Variable",
        name,
        varType: varType as "REAL" | "INTEGER",
      });
    });
  } else {
    const token = currentToken();
    throw new Error(
      `Синтаксическая ошибка в строке ${token.line}, столбец ${token.column}: ожидался тип REAL или INTEGER, получен ${token.type}`
    );
  }

  return variables;
}

function parseStatements(): AstNamespace.StatementNode[] {
  const statements: AstNamespace.StatementNode[] = [];
  while (["IDENTIFIER", "LOOP", "OUTPUT"].includes(currentToken().type)) {
    if (currentToken().type === "IDENTIFIER") {
      statements.push(parseAssignment());
    } else if (currentToken().type === "LOOP") {
      statements.push(parseLoop());
    } else if (currentToken().type === "OUTPUT") {
      statements.push(parseOutput());
    }
    if (currentToken().type !== "END") {
      match("SEMICOLON");
    }
  }
  return statements;
}

function parseAssignment(): AstNamespace.AssignmentNode {
  const token = currentToken();
  const left = token.value;
  checkIdentifier(left, token.line, token.column);
  match("IDENTIFIER");
  match("ASSIGN");
  const right = parseExpression();
  return { type: "Assignment", left, right };
}

function parseExpression(): AstNamespace.ExpressionNode[] {
  const terms: AstNamespace.ExpressionNode[] = [];
  terms.push(parseTerm());
  while (currentToken().type === "MULT") {
    const token = currentToken();
    match("MULT");
    terms.push({ type: "OPERATOR", value: "*" });
    terms.push(parseTerm());
  }
  return terms;
}

function parseTerm(): AstNamespace.ExpressionNode {
  const token = currentToken();
  if (["IDENTIFIER", "NUMBER"].includes(token.type)) {
    const tokenType = token.type as "IDENTIFIER" | "NUMBER";
    if (token.type === "IDENTIFIER") {
      checkIdentifier(token.value, token.line, token.column);
    }
    nextToken();
    return { type: tokenType, value: token.value };
  }
  throw new Error(
    `Синтаксическая ошибка в строке ${token.line}, столбец ${token.column}: ожидался IDENTIFIER или NUMBER, получен ${token.type}`
  );
}

function parseLoop(): AstNamespace.LoopNode {
  match("LOOP");
  const token = currentToken();
  const loopVar = token.value;
  checkIdentifier(loopVar, token.line, token.column);
  match("IDENTIFIER");
  match("FROM");
  const fromToken = currentToken();
  const from = fromToken.value;
  match("NUMBER");
  match("TO");
  const toToken = currentToken();
  const to = toToken.value;
  match("NUMBER");
  match("DO");
  const body = parseStatements();
  return { type: "Loop", var: loopVar, from, to, body };
}

function parseOutput(): AstNamespace.OutputNode {
  match("OUTPUT");
  const token = currentToken();
  const varName = token.value;
  checkIdentifier(varName, token.line, token.column);
  match("IDENTIFIER");
  return { type: "Output", vars: [varName] };
}

function main(): void {
  const program: string = `программа X;
    переменные y,z: целые;
      i: целые;
    z=0;
    цикл i от 1 до 10 выполнить
    z=z*y;
    вывод z;
    конец.`;
  try {
    lexer(program);
    console.log("Токены:", JSON.stringify(tokens, null, 2));
    const ast = parseProgram();
    console.log("Синтаксический анализ успешно завершен!");
    console.log("AST (JSON):", JSON.stringify(ast, null, 2));
  } catch (error) {
    console.error((error as Error).message);
  }
}

main();
