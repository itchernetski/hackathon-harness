// Вся логика продукта. Один файл, без сборки, без зависимостей.

const $ = (sel) => document.querySelector(sel);

function show(screen) {
  document.querySelectorAll('[data-screen]').forEach((s) => {
    s.hidden = s.dataset.screen !== screen;
  });
  window.scrollTo(0, 0);
}

function showError(msg) {
  const el = $('#error');
  el.textContent = msg;
  el.hidden = !msg;
}

// Принимает «45 000», «45000 ₽», «45,5» → число. Люди вводят с пробелами, это нормально.
function parseNumber(raw) {
  // \s покрывает и обычный пробел, и неразрывный — их вставляют автоформат и копипаст.
  const cleaned = String(raw).replace(/\s/g, '').replace(',', '.').replace(/[^\d.]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

const rub = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
});

// ─────────────────────────────────────────────────────────
// ЗДЕСЬ ТВОЙ ПРОДУКТ. Всё остальное в файле трогать не нужно.
function calculate(value) {
  return value * 12;
}
// ─────────────────────────────────────────────────────────

$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  showError('');

  const value = parseNumber($('#value').value);
  if (value === null || value <= 0) {
    // Ошибка говорит, что делать, а не что случилось.
    showError('Введите число больше нуля');
    $('#value').focus();
    return;
  }

  $('#result').textContent = rub.format(calculate(value));
  show('result');
});

// Делегирование: один слушатель на все кнопки навигации.
document.addEventListener('click', (e) => {
  const to = e.target.closest('[data-go]')?.dataset.go;
  if (to) show(to);
});

$('#year').textContent = new Date().getFullYear();
