export namespace AstNamespace {
  export interface ProgramNode {
    type: "Program";
    name: string;
    variables: VariableNode[];
    statements: StatementNode[];
  }

  export interface VariableNode {
    type: "Variable";
    name: string;
    varType: "REAL" | "INTEGER";
  }

  export interface AssignmentNode {
    type: "Assignment";
    left: string;
    right: ExpressionNode[];
  }

  export interface LoopNode {
    type: "Loop";
    var: string;
    from: string;
    to: string;
    body: StatementNode[];
  }

  export interface OutputNode {
    type: "Output";
    vars: string[];
  }

  export type StatementNode = AssignmentNode | LoopNode | OutputNode;

  export interface ExpressionNode {
    type: "IDENTIFIER" | "NUMBER" | "OPERATOR";
    value: string;
  }
}
