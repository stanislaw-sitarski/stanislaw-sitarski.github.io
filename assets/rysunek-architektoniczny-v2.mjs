const tasks = {
  wejscie: {
    test: value => value === 'przedsionek',
    explanation: 'D1 prowadzi do przedsionka. Znajdziesz je w dolnej ścianie po prawej.',
    hint: 'Odszukaj D1 na rzucie parteru i zobacz, jaki podpis jest po wewnętrznej stronie drzwi.',
  },
  widok: {
    test: value => value === 'przekroj',
    explanation: 'Przekrój A–A pokazuje poziomy ±0,00 i +2,70, czyli różnicę 2,70 m.',
    hint: 'Szukaj rysunku, na którym widać pionowe przecięcie wnętrza i poziomy podłogi oraz sufitu.',
  },
  skala: {
    test: value => {
      const decimal = value.trim().replace(/\s*m$/i, '').replace(',', '.');
      if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(decimal)) return false;
      return Number(decimal) === 1.8;
    },
    explanation: '3,6 cm × 50 to 180 cm, czyli 1,8 m.',
    hint: 'Pomnóż długość na rysunku przez 50, a potem zamień centymetry na metry.',
  },
  elewacja: {
    test: value => value === 'prawa',
    explanation: 'D1 są po prawej, od wschodu. Elewację oglądasz od południa, patrząc na północ.',
    hint: 'Odszukaj oznaczenie D1 na elewacji, nie na rzucie ani na przekroju.',
  },
};
const forms = [...document.querySelectorAll('form[data-task]')];
const solved = new Set();
const score = document.getElementById('quiz-score');
const drawScore = () => { score.querySelector('strong').textContent = solved.size + ' / ' + forms.length; };
score.hidden = false;
document.getElementById("quiz-fallback").hidden = true;
drawScore();
forms.forEach(form => {
  const name = form.dataset.task;
  const task = tasks[name];
  if (!task) return;
  const feedback = form.querySelector('.feedback');
  form.querySelector('button').hidden = false;
  form.addEventListener('input', () => {
    solved.delete(name);
    drawScore();
    feedback.textContent = '';
    delete feedback.dataset.state;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = new FormData(form).get('answer');
    if (typeof value !== 'string') return;
    const ok = task.test(value);
    if (ok) solved.add(name);
    else solved.delete(name);
    drawScore();
    feedback.dataset.state = ok ? 'ok' : 'retry';
    feedback.textContent = ok ? 'Dobrze! ' + task.explanation : 'Spróbuj jeszcze raz. ' + task.hint;
  });
});
