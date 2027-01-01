export const CELEBRATION_GOBLETS_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 180 120" fill="none" aria-hidden="true" style="display:block;width:100%;height:100%">
  <g stroke="#fcd34d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
    <path d="M13 15h64l-8 36c-3 15-12 26-24 31-12-5-21-16-24-31z" fill="#7f1d1d"/>
    <path d="M20 24h50M45 82v22m-17 0h34"/>
    <path d="M103 15h64l-8 36c-3 15-12 26-24 31-12-5-21-16-24-31z" fill="#7f1d1d"/>
    <path d="M110 24h50m-25 58v22m-17 0h34"/>
  </g>
  <path d="M19 25h52l-4 22H24zM109 25h52l-4 22h-43z" fill="#b91c1c"/>
  <path d="M78 18c4-7 8-7 12 0m-8-8c4-6 8-6 12 0" stroke="#ef4444" stroke-linecap="round" stroke-width="3"/>
</svg>`;

export function getCelebrationGobletsMarkup(className: string): string {
  return `<div class="${className}" aria-hidden="true" style="display:flex;align-items:center;justify-content:center;width:80px;height:54px;flex:0 0 auto;margin-bottom:4px">${CELEBRATION_GOBLETS_SVG}</div>`;
}
