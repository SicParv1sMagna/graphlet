export class GraphError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GraphError";
  }
}

export class UnknownNodeError extends GraphError {
  constructor(node: string) {
    super(`Unknown node: ${node}`);
    this.name = "UnknownNodeError";
  }
}

export class EmptyGraphError extends GraphError {
  constructor() {
    super("Graph should contain at least one node");
    this.name = "EmptyGraphError";
  }
}

export class InvalidInitialNodeError extends GraphError {
  constructor(node: string) {
    super(`Initial node does not exist: ${node}`);
    this.name = "InvalidInitialNodeError";
  }
}

export class InvalidGuardEdgeError extends GraphError {
  constructor(from: string, to: string) {
    super(`Cannot register guard for missing edge: ${from} -> ${to}`);
    this.name = "InvalidGuardEdgeError";
  }
}

export class DuplicateGuardError extends GraphError {
  constructor(from: string, to: string) {
    super(`Guard already exists for edge: ${from} -> ${to}`);
    this.name = "DuplicateGuardError";
  }
}

export class DuplicatePluginError extends GraphError {
  constructor(name: string) {
    super(`Plugin already registered: ${name}`);
    this.name = "DuplicatePluginError";
  }
}

export class InvalidPluginError extends GraphError {
  constructor(message: string) {
    super(message);
    this.name = "InvalidPluginError";
  }
}
