/**
 * labelStyles.js — CSS of the HTML labels floating over the table (each
 * seat's stack and bet, the pot, the hand shown at showdown). TableChips
 * places them on screen every frame.
 */

let injected = false;

/** Add the CSS to the page, once. */
export function injectChipLabelStyles() {
  if (injected) return;
  injected = true;
  const style = document.createElement('style');
  style.textContent = `
    /* Saloon theme tags (see ui/theme/saloon.css) */
    .chip-labels {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 5;
      font-family: var(--font-ui);
    }
    .chip-label {
      position: absolute;
      left: 0;
      top: 0;
      transform: translate(-50%, -100%);
      white-space: nowrap;
      padding: 0.15rem 0.6rem;
      border-radius: 10px;
      background: linear-gradient(180deg, #fbe9c3, #d7b374);
      border: 3px solid var(--outline);
      box-shadow: 0 3px 0 var(--outline);
      color: var(--outline);
      font-size: 1rem;
      font-variant-numeric: tabular-nums;
      transition: opacity 200ms;
    }
    .chip-label b { color: var(--red-lo); font-weight: normal; }
    .chip-label.bet { font-size: 0.95rem; }
    .chip-label.pot {
      font-size: 1.15rem;
      background: linear-gradient(180deg, var(--gold-hi), var(--gold-lo));
    }
    .chip-label.pot b { color: var(--outline); }
    .chip-label.folded { opacity: 0.5; }
    .chip-label.cleared { opacity: 0; }
    .chip-label.out { opacity: 0.4; }
    .chip-label .hand {
      display: block;
      text-align: center;
      font-family: var(--font-text);
      font-weight: 900;
      font-size: 0.85rem;
      color: var(--red-lo);
    }
    .chip-label[hidden] { display: none; }
    .chip-seat { display: contents; }

    @media (orientation: landscape) and (max-height: 600px) {
      .chip-label {
        padding: 2px 6px;
        border-width: 2px;
        border-radius: 7px;
        box-shadow: 0 2px 0 var(--outline);
        font-size: clamp(12px, 1.8vw, 15px);
        /* Discard desktop projection after a resize. */
        visibility: visible !important;
      }
      .chip-seat {
        position: absolute;
        display: grid;
        justify-items: center;
        gap: 2px;
        transform: translate(-50%, -50%);
      }
      .chip-seat.far { top: 39%; }
      .chip-seat.near { top: 56%; }
      .chip-seat.far.left { left: 28%; }
      .chip-seat.far.right { left: 72%; }
      .chip-seat.near.left { left: 11%; }
      .chip-seat.near.right { left: 89%; }
      .chip-seat.player { left: 68%; top: 57%; }
      .chip-seat .chip-label { position: static; transform: none !important; }
      .chip-label .seat-name {
        display: inline-block;
        max-width: 11vw;
        overflow: hidden;
        text-overflow: ellipsis;
        vertical-align: bottom;
      }
      .chip-label.bet, .chip-label .hand { font-size: 12px; }
      .chip-label.folded { opacity: .7; }
      .chip-label.pot {
        top: 44%;
        left: 50%;
        transform: translate(-50%, -50%) !important;
        font-size: 14px;
      }
    }
  `;
  document.head.appendChild(style);
}
