/**
 * The VirtualMachine class is an abstract class that provides a simple interface to run code in a worker.
 */
export abstract class VirtualMachine {
  private workers = new Map<string, { worker: Worker; finish: () => void }>();

  /**
   * Shared variable state across all workers.
   * @private
   */
  private variables: Map<string, number> = new Map();

  /**
   * The highlight callback function. This function is called when the worker wants to highlight a block.
   * @private
   */
  private highlightCallback: ((id: string | null) => void) | undefined;

  /**
   * The execution state callback function. This function is called when the execution state changes.
   * @private
   */
  private executionStateCallback: ((runningEventTypes: Set<string>) => void) | undefined;

  /**
   * Starts the worker with the given code and delay.
   * @param code The code to run in the worker.
   * @param delay The delay between each step in milliseconds.
   * @param eventType The event type to trigger (e.g., "whenStartClicked", "whenSpriteClicked").
   */
  public async start(code: string, delay: number, eventType: string = "whenStartClicked"): Promise<void> {
    // Stop any existing worker for this event type
    this.stopEvent(eventType);

    const url = this.generateWorkerScriptUrl(this.generateWorkerScript(code, delay, eventType));
    try {
      await new Promise<void>(finish => {
        const worker = new Worker(url);
        this.workers.set(eventType, { worker, finish });
        this.listen(worker, eventType);
        this.executionStateCallback?.(new Set(this.workers.keys()));
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Finish a single execution, including a previous run replaced by the same event. */
  public stopEvent(eventType: string): void {
    const run = this.workers.get(eventType);
    if (!run) return;
    this.workers.delete(eventType);
    run.worker.terminate();
    run.finish();
    this.highlight(null);
    this.executionStateCallback?.(new Set(this.workers.keys()));
  }

  /**
   * Stops all workers.
   */
  public stop(): void {
    Array.from(this.workers.keys()).forEach((eventType) => this.stopEvent(eventType));
  }

  /**
   * Resets the stage to its initial state.
   */
  public abstract reset(): void;

  /**
   * Resets all variables to their initial state.
   */
  public resetVariables(): void {
    this.variables.clear();
  }

  /**
   * Sets the highlight callback function.
   * @param callback The highlight callback function.
   */
  public setHighlightCallback(callback: (id: string | null) => void): void {
    this.highlightCallback = callback;
  }

  /**
   * Sets the execution state callback function.
   * @param callback The execution state callback function. Receives a Set of currently running event types.
   */
  public setExecutionStateCallback(callback: (runningEventTypes: Set<string>) => void): void {
    this.executionStateCallback = callback;
  }

  /**
   * The callables that can be called from the worker. This method should be overridden in the child class.
   * @protected
   */
  protected abstract get callables(): ((...args: any[]) => void)[];

  private get operations() {
    return [this.highlight, this.stop, this.getVariable, this.setVariable, ...this.callables];
  }

  private listen(worker: Worker, eventType: string): void {
    const current = () => this.workers.get(eventType)?.worker === worker;
    const finish = () => { if (current()) this.stopEvent(eventType); };
    const operations = new Map(this.operations.map(fn => [fn.name, fn]));
    worker.onerror = finish;
    worker.onmessageerror = finish;
    worker.onmessage = async (event: MessageEvent<{ type: string; args: unknown[] }>) => {
      if (!current()) return;
      const { type, args } = event.data;
      if (type === "complete") return finish();
      const operation = operations.get(type);
      if (!operation || !Array.isArray(args)) return;
      try {
        const result = await Reflect.apply(operation, this, args);
        if (result != null && current()) worker.postMessage({ type: "result", args: [result] });
      } catch (error) {
        finish();
        throw error;
      }
    };
  }

  /**
   * Generates the worker script with the given code and delay.
   * @param code The code to run in the worker.
   * @param delay The delay between each step in milliseconds.
   * @param eventType The event type to trigger.
   * @private
   */
  private generateWorkerScript(code: string, delay: number, eventType: string): string {
    let script = "";
    script += "let resultResolveFunction;\n";
    script += "async function wait(s) { await new Promise((resolve) => { setTimeout(resolve, s * 1e3) }); }\n";
    script += `async function delay() { await new Promise((resolve) => { setTimeout(resolve, ${delay === 0 ? 16.6 : delay}) }); }\n`;
    script += "function random(from, to) { return Math.floor(Math.random() * (to - from + 1)) + from; }\n";
    script += "onmessage = function (event) { if (event.data.type === 'result') { resultResolveFunction(event.data.args[0]); } };\n";

    this.operations.forEach((callable) => {
      const args = Array(callable.length).fill("x").map((x, i) => `${x}${i}`).join(", ");
      const message = `{ type: "${callable.name}", args: [${args}] }`;
      if (callable.name.startsWith("get") || callable.name.includes("UntilDone")) {
        script += `async function ${callable.name}(${args}) { postMessage(${message.toString()}); return await new Promise((resolve) => { resultResolveFunction = resolve; }); } \n`;
      } else {
        script += `function ${callable.name}(${args}) { postMessage(${message.toString()}); } \n`;
      }
    });
    script += "(async function () {\n";
    script += code;
    script += `if (typeof ${eventType} === 'function') { await ${eventType}(); }\n`;
    script += "})().finally(() => postMessage({ type: 'complete', args: [] }));\n";
    return script;
  }

  /**
   * Generates the blob URL from the given script.
   * @param script The script to run in the worker.
   * @private
   */
  private generateWorkerScriptUrl(script: string): string {
    const blob = new Blob([script], { type: "application/javascript" });
    return URL.createObjectURL(blob);
  }

  /**
   * Highlights the block with the given id.
   * @param id The id of the block to highlight.
   * @private
   */
  private highlight(id: string | null): void {
    if (this.highlightCallback) {
      this.highlightCallback(id);
    }
  }

  /**
   * Gets a variable value from the shared state.
   * @param name The name of the variable.
   * @returns The value of the variable, or undefined if not set.
   * @private
   */
  private getVariable(name: string): number {
    return this.variables.get(name) ?? 0;
  }

  /**
   * Sets a variable value in the shared state.
   * @param name The name of the variable.
   * @param value The value to set.
   * @private
   */
  private setVariable(name: string, value: number): void {
    this.variables.set(name, value);
  }
}
