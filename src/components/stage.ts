import {
  property, query, state,
} from "lit/decorators.js";
import {
  CSSResult, html, nothing, PropertyValues, TemplateResult,
} from "lit";
import { until } from "lit/directives/until.js";
import { LitElementWw } from "@webwriter/lit";
import { widgetMsg } from "@webwriter/lit/localize";
import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import AdjustmentsIcon from "@tabler/icons/outline/adjustments.svg";
import PlayerStopIcon from "@tabler/icons/outline/player-stop.svg";
import PlayerPlayIcon from "@tabler/icons/outline/player-play.svg";
import RefreshIcon from "@tabler/icons/outline/refresh.svg";
import RestoreIcon from "@tabler/icons/outline/restore.svg";

import SlButton from "@shoelace-style/shoelace/dist/components/button/button.component.js";
import SlCheckbox from "@shoelace-style/shoelace/dist/components/checkbox/checkbox.component.js";
import SlDialog from "@shoelace-style/shoelace/dist/components/dialog/dialog.component.js";
import SlDivider from "@shoelace-style/shoelace/dist/components/divider/divider.component.js";
import SlRange from "@shoelace-style/shoelace/dist/components/range/range.component.js";
import SlSpinner from "@shoelace-style/shoelace/dist/components/spinner/spinner.component.js";
import SlTab from "@shoelace-style/shoelace/dist/components/tab/tab.component.js";
import SlTabGroup from "@shoelace-style/shoelace/dist/components/tab-group/tab-group.component.js";
import SlTabPanel from "@shoelace-style/shoelace/dist/components/tab-panel/tab-panel.component.js";

import { codeStyles, styles } from "./stage.styles";
import { stageTypeName } from "./messages";
import { PixiApplication } from "./pixi/application";
import { CodeHighlightingEvent } from "../model/events";
import { StageApplication } from "./stage-application";
import { StageType } from "../model/stage-type";
import { Toolbar } from "./toolbar";
import { ToolbarButton } from "./toolbar-button";

hljs.registerLanguage("javascript", javascript);

/**
 * The stage component.
 */
export class Stage extends LitElementWw {
  private readonly msg = widgetMsg(this);

  /**
   * The application that is used to render the stage.
   */
  public stageApplication: StageApplication;

  /**
   * The selected stage type.
   */
  @property({ type: String })
  public accessor stageType: StageType;

  /**
   * The readable code.
   */
  @property({ type: String })
  public accessor readableCode: string;

  /**
   * The executable code.
   */
  @property({ type: String })
  public accessor executableCode: string;

  /** The stage as a picture, taken before printing, because a WebGL canvas can print blank. */
  @state()
  private accessor printImage = "";

  private printAbort?: AbortController;

  /** The readable code as highlighted HTML. Rendering only reuses it; it changes with the code. */
  private highlightedCode = "";

  /**
   * The stage element.
   * @private
   */
  @query("#stage")
  private accessor stageElement!: SlTabPanel;

  /**
   * The VM options dialog element.
   * @private
   */
  @query("#vm-options-dialog")
  private accessor vmOptionsDialog!: SlDialog;

  /**
   * Whether block highlighting is enabled.
   * @private
   */
  @state()
  private accessor vmBlockHighlighting: boolean = true;

  /**
   * The delay between each block execution.
   * @private
   */
  @state()
  private accessor vmDelay: number = 100;

  /**
   * Whether any event is currently running.
   * @private
   */
  @state()
  private accessor isAnyEventRunning: boolean = false;

  /**
   * Whether whenStartClicked is currently running.
   * @private
   */
  @state()
  private accessor isWhenStartClickedRunning: boolean = false;

  /**
   * The resize observer.
   * @private
   */
  private readonly resizeObserver: ResizeObserver;

  /**
   * Settles with "ready" when the stage application is shown, or "error" when it failed to start.
   * @private
   */
  @state()
  private accessor applicationReady: Promise<"ready" | "error"> = new Promise(() => {});

  static scopedElements = {
    "webwriter-blocks-toolbar": Toolbar,
    "webwriter-blocks-toolbar-button": ToolbarButton,
    "sl-spinner": SlSpinner,
    "sl-tab-group": SlTabGroup,
    "sl-tab": SlTab,
    "sl-tab-panel": SlTabPanel,
    "sl-dialog": SlDialog,
    "sl-button": SlButton,
    "sl-checkbox": SlCheckbox,
    "sl-range": SlRange,
    "sl-divider": SlDivider,
  };

  /**
   * @inheritDoc
   */
  public static get styles(): CSSResult[] {
    return [
      styles,
      codeStyles,
    ];
  }

  constructor() {
    super();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
  }

  /**
   * @inheritDoc
   */
  public connectedCallback() {
    super.connectedCallback();

    this.printAbort = new AbortController();
    const { signal } = this.printAbort;
    this.ownerDocument.defaultView?.addEventListener("beforeprint", () => { this.printImage = this.stageApplication?.snapshot() ?? ""; }, { signal });
    this.ownerDocument.defaultView?.addEventListener("afterprint", () => { this.printImage = ""; }, { signal });

    this.applyStageType();
  }

  /**
   * @inheritDoc
   */
  public disconnectedCallback() {
    super.disconnectedCallback();

    this.resizeObserver.disconnect();
    this.printAbort?.abort();
    // Stops the render loop and the workers of a stage that is no longer in a document.
    this.stageApplication?.destroy();
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);
    if (changedProperties.has("readableCode")) {
      this.highlightedCode = hljs.highlight(this.readableCode, { language: "javascript" }).value;
    }
  }

  /**
   * @inheritDoc
   */
  public render(): TemplateResult {
    const stageState = until(
      this.applicationReady.then((state) => (state === "error" ? html`<div class="error">${this.msg("An error occurred!")}</div>` : nothing)),
      html`<sl-spinner></sl-spinner>`,
    );

    return html`
        <webwriter-blocks-toolbar>
            <div>
                <webwriter-blocks-toolbar-button id="settings"
                                                 label=${this.msg("Execution Options")}
                                                 icon=${AdjustmentsIcon}
                                                 .disabled=${this.isAnyEventRunning}
                                                 @click=${this.handleVmOptionsClick}>
                </webwriter-blocks-toolbar-button>
                <webwriter-blocks-toolbar-button id="reset"
                                                 label=${this.msg("Reset Stage")}
                                                 icon=${RestoreIcon}
                                                 .disabled=${this.isAnyEventRunning}
                                                 @click=${this.handleResetStageClick}>
                </webwriter-blocks-toolbar-button>
            </div>
            <div>
                <webwriter-blocks-toolbar-button id="stop"
                                                 label=${this.msg("Stop Execution")}
                                                 icon=${PlayerStopIcon}
                                                 .disabled=${!this.isAnyEventRunning}
                                                 @click=${this.handleStopClick}>
                </webwriter-blocks-toolbar-button>
                <webwriter-blocks-toolbar-button id="start"
                                                 label=${this.isWhenStartClickedRunning ? this.msg("Restart Execution") : this.msg("Start Execution")}
                                                 icon=${this.isWhenStartClickedRunning ? RefreshIcon : PlayerPlayIcon}
                                                 @click=${this.handleStartClick}>
                </webwriter-blocks-toolbar-button>
            </div>
        </webwriter-blocks-toolbar>
        ${this.printImage ? html`<img class="print-image" part="print-image" alt=${stageTypeName(this.msg, this.stageType)} src=${this.printImage}>` : nothing}
        <sl-tab-group placement="bottom" @sl-tab-show=${this.handleTabShow}>
            <sl-tab slot="nav" panel="stage" active>${stageTypeName(this.msg, this.stageType)}
            </sl-tab>
            <sl-tab slot="nav" panel="code">${stageTypeName(this.msg, "code")}</sl-tab>
            <sl-tab-panel name="stage" id="stage" active>
                ${stageState}
            </sl-tab-panel>
            <sl-tab-panel name="code" id="code">
                <pre><code>${unsafeHTML(this.highlightedCode)}</code></pre>
            </sl-tab-panel>
        </sl-tab-group>
        <sl-dialog label="Execution Options" id="vm-options-dialog">
            <div class="group">
                <sl-checkbox help-text="Highlight blocks as they are executed." 
                             .checked=${this.vmBlockHighlighting}
                             @sl-change=${this.handleBlockHighlightingChange}>
                    Block highlighting
                </sl-checkbox>
            </div>
            <sl-divider></sl-divider>
            <div class="group" style="gap: 0">
                <span class="label">Delay (ms)</span>
                <div style="display: flex; gap: var(--sl-spacing-x-small);">
                    <sl-range help-text="The delay between each block execution."
                              style="width: 100%;"
                              min="0"
                              max="1000"
                              step="100"
                              .value=${this.vmDelay}
                              @sl-change=${this.handleDelayChange}>
                    </sl-range>
                    <span style="width: 100px; font-style: italic; color: var(--sl-color-gray-500); font-size: 14px; padding-top: 3px">
                        ${this.vmDelay} ms
                    </span>
                </div>
            </div>
            <sl-button slot="footer"
                       variant="primary"
                       @click="${() => this.vmOptionsDialog.hide()}">
                Save
            </sl-button>
        </sl-dialog>
    `;
  }

  /**
   * @inheritDoc
   */
  protected updated(changedProperties: Map<string | number | symbol, unknown>): void {
    if (changedProperties.get("stageType")) {
      this.applyStageType();
    }
    if (changedProperties.has("executableCode") || changedProperties.has("vmDelay")) {
      if (this.stageApplication) {
        this.stageApplication.setExecutionContext(this.executableCode, this.vmDelay);
      }
    }
  }

  /**
   * Handles the resize event.
   * @private
   */
  private handleResize(): void {
    this.stageApplication.resize();
  }

  /**
   * Handles the tab show event.
   * Resizes the stage when its tab is shown to ensure it is visible if the width has changed.
   * @private
   */
  private handleTabShow(event: CustomEvent): void {
    if (event.detail.name === "stage") {
      requestAnimationFrame(() => this.stageApplication.resize());
    }
  }

  /**
   * Handles the VM options click event.
   * @private
   */
  private handleVmOptionsClick(): void {
    this.vmOptionsDialog.show().catch();
  }

  /**
   * Handles the reset stage click event.
   * @private
   */
  private handleResetStageClick(): void {
    this.stageApplication.virtualMachine.reset();
  }

  /**
   * Handles the start click event.
   * @private
   */
  private async handleStartClick(): Promise<void> {
    await this.stageApplication.virtualMachine.start(this.executableCode, this.vmDelay, "whenStartClicked");
  }

  /**
   * Handles the stop click event.
   * @private
   */
  private handleStopClick(): void {
    this.stageApplication.virtualMachine.stop();
  }

  /**
   * Handles the execution state change event.
   * @param runningEventTypes The set of currently running event types.
   * @private
   */
  private handleExecutionStateChange(runningEventTypes: Set<string>): void {
    const running = runningEventTypes.size > 0;
    if (running !== this.isAnyEventRunning) {
      this.dispatchEvent(new CustomEvent("executionchange", { detail: running, bubbles: true, composed: true }));
    }
    this.isAnyEventRunning = running;
    this.isWhenStartClickedRunning = runningEventTypes.has("whenStartClicked");
  }

  /**
   * Handles the block highlighting change event.
   * @param event The change event.
   * @private
   */
  private handleBlockHighlightingChange(event: Event): void {
    const checkbox = event.target as SlCheckbox;
    this.vmBlockHighlighting = checkbox.checked;
  }

  /**
   * Handles the delay change event.
   * @param event The change event.
   * @private
   */
  private handleDelayChange(event: Event): void {
    const range = event.target as SlRange;
    this.vmDelay = range.value as number;
  }

  /**
   * Handles the code highlighting event.
   * @param id The block ID.
   * @private
   */
  private handleCodeHighlighting(id: string | null): void {
    if (!this.vmBlockHighlighting) return;
    const event = new CodeHighlightingEvent(id);
    this.dispatchEvent(event);
  }

  /**
   * Applies the selected stage type.
   * @private
   */
  private applyStageType(): void {
    if (this.stageApplication) {
      this.resizeObserver.unobserve(this.stageApplication.container);
      this.stageApplication.destroy();
    }
    switch (this.stageType) {
      case StageType.CANVAS:
        this.stageApplication = new PixiApplication();
        break;
      default:
        throw new Error("Invalid stage type.");
    }
    const application = this.stageApplication;
    this.applicationReady = application.initComplete.then(() => {
      if (application !== this.stageApplication || !this.isConnected) return "ready";
      this.stageElement.appendChild(application.container);
      // The available canvas width can change with the tab height even when the stage stays the same size.
      this.resizeObserver.observe(application.container);
      application.virtualMachine.setHighlightCallback(this.handleCodeHighlighting.bind(this));
      application.virtualMachine.setExecutionStateCallback(this.handleExecutionStateChange.bind(this));

      // Set stage's host element to the webwriter-block-based-code root
      const hostElement = (this.getRootNode() as ShadowRoot)?.host as HTMLElement;
      if (hostElement) {
        application.setHostElement(hostElement);
      }

      application.container.setAttribute("aria-label", stageTypeName(this.msg, this.stageType));
      application.show();
      return "ready";
    }, (error: unknown) => {
      console.error(error);
      return "error";
    });
  }
}
