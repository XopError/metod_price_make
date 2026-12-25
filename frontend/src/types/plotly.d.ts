// Описываем типы библиотеки графиков
declare module 'plotly.js-basic-dist-min' {
  // Переменная: Plotly
  const Plotly: {
    // Поле: создание или обновление графика
    react: (node: HTMLElement, data: object[], layout: object, config: object) => Promise<void>;
    // Поле: очистка графика
    purge: (node: HTMLElement) => void;
    // Поле: инструменты размера графика
    Plots: {
      // Поле: изменение размера графика
      resize: (node: HTMLElement) => Promise<void>;
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  };
  // Делаем это основным экспортом файла
  export default Plotly;
// Завершаем текущий блок
}
