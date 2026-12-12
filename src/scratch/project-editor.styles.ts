import { css } from "lit";

export const styles = css`
  :host {
    display: block;
    height: 100%;
    min-height: 0;
  }

  webwriter-blocks-application {
    height: 100%;
  }

  #overlay-root,
  #dialog-overlay {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    overflow: visible;
    z-index: 1000;
  }

  .pane {
    display: flex;
    flex-direction: column;
    gap: var(--sl-spacing-x-small);
    height: 100%;
    min-height: 0;
    min-width: 0;
  }

  #workspace {
    position: relative;
    flex: 1;
    min-height: 0;
    border: 1px solid var(--sl-color-gray-300);
    border-radius: var(--sl-border-radius-medium);
    overflow: hidden;
    background: #f9f9f9;
  }

  #workspace.blocked {
    pointer-events: none;
    opacity: 0.4;
  }

  .controls {
    display: flex;
    align-items: center;
    gap: var(--sl-spacing-2x-small);
    min-height: 34px;
  }

  .controls .spacer {
    flex: 1;
  }

  .run-button {
    border: 1px solid var(--sl-color-gray-300);
    border-radius: var(--sl-border-radius-medium);
  }

  #flag {
    background-color: var(--sl-color-success-50);
  }

  #flag::part(icon) {
    color: var(--sl-color-success-600);
  }

  #flag.running {
    background-color: var(--sl-color-success-200);
  }

  #stop {
    background-color: var(--sl-color-danger-50);
  }

  #stop::part(icon) {
    color: var(--sl-color-danger-600);
  }

  #frame {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    flex: none;
    overflow: hidden;
    border: 1px solid var(--sl-color-gray-300);
    border-radius: var(--sl-border-radius-medium);
    background: white;
    touch-action: none;
  }

  #frame:focus-visible {
    outline: var(--sl-focus-ring);
    outline-offset: 1px;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }

  #overlay {
    position: absolute;
    left: 0;
    top: 0;
    width: 480px;
    height: 360px;
    transform-origin: 0 0;
    pointer-events: none;
  }

  .monitor {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 3px 5px;
    border: 1px solid #c4ccd9;
    border-radius: 4px;
    background: #e6f0ff;
    color: #575e75;
    font: 500 12px "Helvetica Neue", Helvetica, Arial, sans-serif;
    pointer-events: auto;
    white-space: nowrap;
  }

  .monitor .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .monitor .value {
    min-width: 40px;
    padding: 0 5px;
    border-radius: 4px;
    background: #ff8c1a;
    color: white;
    text-align: center;
  }

  .monitor.large {
    padding: 0;
    border: none;
    background: transparent;
  }

  .monitor.large .value {
    min-width: 48px;
    padding: 3px 8px;
    font-size: 16px;
  }

  .monitor input[type="range"] {
    width: 100%;
    margin: 0;
  }

  .monitor.list {
    width: 100px;
    height: 180px;
    padding: 0;
    white-space: normal;
  }

  .monitor.list header,
  .monitor.list footer {
    padding: 3px 5px;
    text-align: center;
    background: white;
  }

  .monitor.list ol {
    flex: 1;
    margin: 0;
    padding: 2px 4px 2px 22px;
    overflow: auto;
    background: #e6f0ff;
  }

  .monitor.list li {
    margin: 1px 0;
    padding: 0 4px;
    border-radius: 3px;
    background: #fc662c;
    color: white;
    overflow-wrap: anywhere;
  }

  #question {
    position: absolute;
    left: 4%;
    right: 4%;
    bottom: 3%;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px;
    border: 2px solid #c4ccd9;
    border-radius: 8px;
    background: white;
  }

  #question form {
    display: flex;
    gap: 4px;
  }

  #question sl-input {
    flex: 1;
  }

  .notice {
    display: flex;
    gap: var(--sl-spacing-x-small);
    align-items: flex-start;
    padding: var(--sl-spacing-2x-small) var(--sl-spacing-x-small);
    border: 1px solid var(--sl-color-warning-300);
    border-radius: var(--sl-border-radius-medium);
    background: var(--sl-color-warning-50);
    color: var(--sl-color-warning-900);
    font-size: var(--sl-font-size-small);
    user-select: text;
  }

  .notice sl-icon {
    flex: none;
    margin-top: 2px;
  }

  .notice.error {
    border-color: var(--sl-color-danger-300);
    background: var(--sl-color-danger-50);
    color: var(--sl-color-danger-900);
  }

  #status {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--sl-spacing-medium);
    background: rgb(255 255 255 / 0.85);
    text-align: center;
  }

  sl-tab-group {
    flex: 1;
    min-height: 0;
    --indicator-color: var(--ww-theme-accent-1, var(--sl-color-primary-600));
  }

  sl-tab-group::part(base) {
    height: 100%;
  }

  sl-tab-group::part(body) {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }

  sl-tab::part(base) {
    padding: var(--sl-spacing-2x-small) var(--sl-spacing-small);
  }

  sl-tab-panel::part(base) {
    padding: var(--sl-spacing-x-small) 0;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
    gap: var(--sl-spacing-x-small);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: 100%;
    padding: 4px;
    border: 2px solid var(--sl-color-gray-200);
    border-radius: var(--sl-border-radius-medium);
    background: white;
    color: inherit;
    font: inherit;
    font-size: var(--sl-font-size-x-small);
    cursor: pointer;
    box-sizing: border-box;
  }

  .tile:hover {
    border-color: var(--sl-color-primary-300);
  }

  .tile[aria-pressed="true"],
  .tile[aria-current="true"] {
    border-color: var(--ww-theme-accent-1, var(--sl-color-primary-600));
    background: var(--sl-color-primary-50);
  }

  .tile img {
    width: 56px;
    height: 42px;
    object-fit: contain;
  }

  .tile .name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tile .index {
    position: absolute;
    left: 4px;
    top: 2px;
    color: var(--sl-color-gray-500);
  }

  .item-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sl-spacing-2x-small);
    align-items: center;
    margin-bottom: var(--sl-spacing-x-small);
  }

  .item-actions sl-input {
    flex: 1 1 120px;
  }

  .sprite-info {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
    gap: var(--sl-spacing-x-small);
    margin-bottom: var(--sl-spacing-x-small);
  }

  .sprite-info .wide {
    grid-column: 1 / -1;
  }

  input[type="file"] {
    display: none;
  }

  #procedure-workspace {
    position: relative;
    height: 220px;
    border: 1px solid var(--sl-color-gray-300);
    border-radius: var(--sl-border-radius-medium);
    overflow: hidden;
  }

  .procedure-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sl-spacing-x-small);
    margin: var(--sl-spacing-small) 0;
  }

  sl-dialog::part(panel) {
    max-width: min(560px, 95vw);
  }

  sl-dialog sl-radio-group {
    margin-top: var(--sl-spacing-small);
  }

  .print-image {
    display: none;
  }

  @media print {
    .controls,
    sl-tab-group,
    #question {
      display: none;
    }

    canvas {
      display: none;
    }

    .print-image {
      display: block;
      width: 100%;
    }
  }
`;
