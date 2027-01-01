/** Flat pictograms on a 24 x 24 grid, drawn to read like road signs. */
const paths: Record<string, string> = {
  filter: 'M5 3h14v5l-5 5v6l-4 2v-8L5 8z',
  tablets: 'M8 3a5 5 0 0 1 5 5v1H3V8a5 5 0 0 1 5-5zM3 11h10v1a5 5 0 0 1-10 0zM17 12a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  raft: 'M2 13h20l-3 6H5zM11 3h2v9h-2zM14 4l5 6h-5z',
  rope: 'M12 3a8 8 0 1 0 5 14l3 4 1.5-1.5-3-4A8 8 0 0 0 12 3zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  drybag: 'M8 2h8v3H8zM7 6h10l2 4v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-9zm1 6v2h8v-2z',
  radio: 'M17 2l1 2-9 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM8 11a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zm6 1v2h5v-2zm0 4v2h5v-2z',
  batteries: 'M4 6h2V4h3v2h2v15H4zm9 0h2V4h3v2h2v15h-7zM6 11v2h3v-2zm9 0v2h3v-2z',
  solar: 'M4 5h16l2 11H2zm2.500 2-.5 3h5V7zm6.500 0v3h5l-.5-3zM5.500 12l-.4 2H11v-2zm7.500 0v2h5.900l-.4-2zM11 17h2v3h4v2H7v-2h4z',
  torch: 'M3 9h10l5-4h3v14h-3l-5-4H3zm4 2v2h3v-2z',
  masks: 'M5 7c4 0 5-2 7-2s3 2 7 2v2h3v6h-3c-1 3-4 5-7 5s-6-2-7-5H2V9h3zm-1 4v2h1v-2zm15 0v2h1v-2zM8 10v1.500h8V10zm0 3.500V15h8v-1.500z',
  gloves: 'M7 22v-6L3 11l2-2 3 2V4h2v6h1V2h2v8h1V3h2v7h1V5h2v10l-2 3v4z',
  disinfectant: 'M8 3h8l3 3h-5v3l2 3v10H6V12l2-3zm2 11v5h3v-5z',
  soap: 'M4 11h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zm3 3v3h10v-3zM8 4a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zm7-2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  firstaid: 'M9 3h6v3h6v15H3V6h6zm1.500 7v2.500H8v3h2.500V18h3v-2.500H16v-3h-2.500V10z',
  thermometer: 'M10 2h4v11a5 5 0 1 1-4 0zm1.500 3v9.500a2.500 2.500 0 1 0 1 0V5z',
  tape: 'M12 2a10 10 0 1 0 10 10v8h-4a10 10 0 0 0 4-8A10 10 0 0 0 12 2zm0 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  flood: 'M12 2l8 6v4H4V8zM2 14c2 0 2 1.500 5 1.500S10 14 12 14s2 1.500 5 1.500S20 14 22 14v2.500c-2 0-2 1.500-5 1.500s-3-1.500-5-1.500S10 18 7 18s-3-1.500-5-1.500zm0 5c2 0 2 1.500 5 1.500S10 19 12 19s2 1.500 5 1.500S20 19 22 19v2.500H2z',
  blackout: 'M13 1L4 14h6l-2 9 11-14h-7z',
  pandemic: 'M11 2h2v3.100a7 7 0 0 1 3.200 1.300l2.200-2.200 1.400 1.400-2.200 2.200A7 7 0 0 1 18.900 11H22v2h-3.100a7 7 0 0 1-1.300 3.200l2.200 2.200-1.400 1.400-2.200-2.200a7 7 0 0 1-3.200 1.300V22h-2v-3.100a7 7 0 0 1-3.200-1.300l-2.200 2.200-1.400-1.400 2.200-2.200A7 7 0 0 1 5.100 13H2v-2h3.100a7 7 0 0 1 1.300-3.200L4.200 5.600l1.400-1.400 2.200 2.200A7 7 0 0 1 11 5.100zM9.500 8a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm4.500 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  event: 'M10.500 4h3v10h-3zm0 12h3v3.500h-3z',
};
export const Icon = ({ id }: { id: string }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d={paths[id] ?? paths.event} /></svg>
);
/** Yellow diamond road sign. */
export const Sign = ({ id }: { id: string }) => <span className="sign"><span><Icon id={id} /></span></span>;
