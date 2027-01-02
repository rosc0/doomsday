/** Flat pictograms on a 24 x 24 grid, drawn to read like road signs. */
const paths: Record<string, string> = {
  filter: 'M5 3h14v5l-5 5v6l-4 2v-8L5 8z',
  tablets: 'M8 3a5 5 0 0 1 5 5v1H3V8a5 5 0 0 1 5-5zM3 11h10v1a5 5 0 0 1-10 0zM17 12a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  raft: 'M2 13h20l-3 6H5zM11 3h2v9h-2zM14 4l5 6h-5z',
  rope: 'M12 3a8 8 0 1 0 5 14l3 4 1.5-1.5-3-4A8 8 0 0 0 12 3zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  radio: 'M17 2l1 2-9 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM8 11a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zm6 1v2h5v-2zm0 4v2h5v-2z',
  batteries: 'M4 6h2V4h3v2h2v15H4zm9 0h2V4h3v2h2v15h-7zM6 11v2h3v-2zm9 0v2h3v-2z',
  solar: 'M4 5h16l2 11H2zm2.500 2-.5 3h5V7zm6.500 0v3h5l-.5-3zM5.500 12l-.4 2H11v-2zm7.500 0v2h5.900l-.4-2zM11 17h2v3h4v2H7v-2h4z',
  torch: 'M3 9h10l5-4h3v14h-3l-5-4H3zm4 2v2h3v-2z',
  masks: 'M5 7c4 0 5-2 7-2s3 2 7 2v2h3v6h-3c-1 3-4 5-7 5s-6-2-7-5H2V9h3zm-1 4v2h1v-2zm15 0v2h1v-2zM8 10v1.500h8V10zm0 3.500V15h8v-1.500z',
  gloves: 'M7 22v-6L3 11l2-2 3 2V4h2v6h1V2h2v8h1V3h2v7h1V5h2v10l-2 3v4z',
  bleach: 'M8 3h8l3 3h-5v3l2 3v10H6V12l2-3zm2 11v5h3v-5z',
  soap: 'M4 11h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zm3 3v3h10v-3zM8 4a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zm7-2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  firstaid: 'M9 3h6v3h6v15H3V6h6zm1.500 7v2.500H8v3h2.500V18h3v-2.500H16v-3h-2.500V10z',
  medicine: 'M7 2h10v4H7zM6 7h12v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zm5 3v2.500H8.500v3H11V18h2v-2.500h2.500v-3H13V10z',
  extinguisher: 'M9 2h5v2h4v2h-4v1a4 4 0 0 1 3 4v11H7V11a4 4 0 0 1 3-4V5L5 8 4 6l5-3zM10 12v5h4v-5z',
  blanket: 'M4 3h16v4H4zm0 6h16v12l-3-2-2.500 2-2.500-2-2.500 2L7 19l-3 2zm7 2-2 3a3 3 0 1 0 6 0c0-2-2-2-2-4z',
  respirator: 'M12 3c4 0 7 3 7 7v3a4 4 0 1 1-4 5.500h-6A4 4 0 1 1 5 13v-3c0-4 3-7 7-7zm-4 5v3h8V8zm-3 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  goggles: 'M1 9h2l2-3h14l2 3h2v4h-2l-2 5h-5l-2-3-2 3H5l-2-5H1zm5.500-.500L5.500 12l1.200 3.500h2L11 12V8.500zm6.500 0V12l2.300 3.500h2l1.200-3.500-1-3.500z',
  tent: 'M11 3h2l10 18h-8l-3-7-3 7H1z',
  sleepingbag: 'M8 2h8a4 4 0 0 1 4 4v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a4 4 0 0 1 4-4zm0 3v4h8V5zM6 11v2h12v-2zm0 4v2h12v-2z',
  wildfire: 'M13 1c1 4 6 7 6 13a7 7 0 0 1-14 0c0-3 1.500-5 3-6.500 0 2 .5 3 1.500 3.500C9 7 10.500 3.500 13 1zm-1 12c-1.500 1.500-2.500 2.500-2.500 4a2.500 2.500 0 0 0 5 0c0-1.500-1.500-2.500-2.500-4z',
  blueprint: 'M3 3h18v18H3zm2 2v6h6V5zm8 0v2h6V5zm0 4v2h6V9zM5 13v6h6v-6zm8 0v6h6v-6zm1.500 1.500h3v3h-3z',
  bed: 'M2 5h3v8h17v7h-3v-3H5v3H2zm5 3h4a2 2 0 0 1 2 2v1H7zm9-4h2v2h2v2h-2v2h-2V8h-2V6h2z',
  gear: 'M10 1h4l.6 3 2 .9L19.300 3.200l2 2.800-1.900 2.300.5 2.200L22.800 12l-.8 3.300-3 .1-1.300 1.800.9 2.900-3 1.600L13.300 19h-2.600l-2.300 2.700-3-1.600.9-2.900L5 15.400l-3-.1L1.200 12l2.900-1.500.5-2.200L2.700 6l2-2.800L7.400 4.900l2-.9zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  trash: 'M9 2h6v2h6v3H3V4h6zM5 9h14l-1 13H6zm4 2v9h1.500v-9zm4.500 0v9H15v-9z',
  run: 'M2 5h12v11H2zm13 3h4l3 4v4h-7zM6 15a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm11 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  flood: 'M12 2l8 6v4H4V8zM2 14c2 0 2 1.500 5 1.500S10 14 12 14s2 1.500 5 1.500S20 14 22 14v2.500c-2 0-2 1.500-5 1.500s-3-1.500-5-1.500S10 18 7 18s-3-1.500-5-1.500zm0 5c2 0 2 1.500 5 1.500S10 19 12 19s2 1.500 5 1.500S20 19 22 19v2.500H2z',
  blackout: 'M13 1L4 14h6l-2 9 11-14h-7z',
  pandemic: 'M11 2h2v3.100a7 7 0 0 1 3.200 1.300l2.200-2.200 1.400 1.400-2.200 2.200A7 7 0 0 1 18.900 11H22v2h-3.100a7 7 0 0 1-1.300 3.200l2.200 2.200-1.400 1.400-2.200-2.200a7 7 0 0 1-3.200 1.300V22h-2v-3.100a7 7 0 0 1-3.200-1.300l-2.200 2.200-1.400-1.400 2.200-2.200A7 7 0 0 1 5.100 13H2v-2h3.100a7 7 0 0 1 1.300-3.200L4.200 5.600l1.400-1.400 2.200 2.200A7 7 0 0 1 11 5.100zM9.500 8a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm4.500 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  forage: 'M10 2a8 8 0 0 1 6.300 12.900l5.400 5.400-1.400 1.400-5.400-5.400A8 8 0 1 1 10 2zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  coffee: 'M3 8h14v2h2a3.500 3.500 0 0 1 0 7h-2.300A5 5 0 0 1 12 20H8a5 5 0 0 1-5-5zm14 4v3h2a1.500 1.500 0 0 0 0-3zM7 2h2v4H7zm4 0h2v4h-2z',
  planning: 'M9 2h6v2h4v18H5V4h4zM8 9v2h8V9zm0 4v2h8v-2zm0 4v2h5v-2z',
  combine: 'M3 4h11l4 3v3h-4l-1-1h-2v13H7V9H3z',
  repack: 'M7 3l5 5H9v8H5V8H2zm10 18l-5-5h3V8h4v8h3z',
  hideout: 'M12 2l10 9h-3v11h-5v-7h-4v7H5V11H2z',
  shelving: 'M3 2h3v2h12V2h3v20h-3v-2H6v2H3zm3 5v4h12V7zm0 7v3h12v-3z',
  lookout: 'M12 5c5 0 8.500 3.500 10 7-1.500 3.500-5 7-10 7S3.500 15.500 2 12c1.500-3.500 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  stash: 'M10 2h4v7h4l-6 6-6-6h4zM3 15h3v4h12v-4h3v7H3z',
  haul: 'M9 2h6v5h3l-6 6-6-6h3zM2 14h6v8H2zm7 0h6v8H9zm7 0h6v8h-6z',
  fieldkit: 'M9 3h6v3h7v15H2V6h7zm2 3h2V5h-2zm1 3-4 5h3v4l5-6h-3.500z',
  crate: 'M12 1.500l10 5v11l-10 5-10-5v-11zM12 4L6.500 6.700 12 9.500l5.500-2.800zM4.500 8.700v7.200l6.200 3.100v-7.200z',
  bolt: 'M13 1L4 14h6l-2 9 11-14h-7z',
  barricade: 'M12 2l9 3v6c0 6-4 9.500-9 11-5-1.500-9-5-9-11V5z',
  sabotage: 'M14 5l2-2 3 1 2-2 1 1-2 3-3-.500-1.200 1.200 1.700 1.800-1.500 1.500A7 7 0 1 1 12.500 7.500L14 6z',
  event: 'M10.500 4h3v10h-3zm0 12h3v3.500h-3z',
};
export const Icon = ({ id }: { id: string }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d={paths[id] ?? paths.event} /></svg>
);
/** Yellow diamond road sign. */
export const Sign = ({ id }: { id: string }) => <span className="sign"><span><Icon id={id} /></span></span>;

const body = 'M12 1.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM8 10h8a3 3 0 0 1 3 3v8h-3v-7h-1v18h-2.500v-10h-1v10H9V14H8v7H5v-8a3 3 0 0 1 3-3z';
/** One of the family. The third and fourth are shorter, the first has a stick. */
export function Figure({ index }: { index: number }) {
  const scale = [0.94, 1, 0.84, 0.66][index] ?? 1;
  return (
    <svg className="figure" viewBox="0 0 28 33" aria-hidden="true">
      <g transform={`translate(${14 - 12 * scale} ${33 - 32 * scale}) scale(${scale})`}><path d={body} /></g>
      {index === 0 && <path d="M25 19h-3.500v2H23v12h2z" />}
    </svg>
  );
}
