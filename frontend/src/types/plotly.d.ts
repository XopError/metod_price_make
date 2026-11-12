declare module 'plotly.js-basic-dist-min' {
  const Plotly:{react:(node:HTMLElement,data:object[],layout:object,config:object)=>Promise<void>;purge:(node:HTMLElement)=>void;Plots:{resize:(node:HTMLElement)=>Promise<void>}};
  export default Plotly;
}
