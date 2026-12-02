const editor = document.querySelector('#editor');
const title = document.querySelector('#title');
const content = document.querySelector('#content');
const token = document.querySelector('#token');
const message = document.querySelector('#message');
const search = document.querySelector('#search');
const entriesElement = document.querySelector('#entries');
const cancel = document.querySelector('#cancel');
const heading = document.querySelector('#editor-heading');
let entries = [];
let editingId = null;

function resetEditor() {
  editingId = null;
  title.value = '';
  content.value = '';
  heading.textContent = 'Add knowledge';
  cancel.hidden = true;
}

function render() {
  entriesElement.replaceChildren();
  const query = search.value.toLowerCase();
  const visible = entries.filter(entry => `${entry.title} ${entry.content}`.toLowerCase().includes(query));
  if (!visible.length) {
    entriesElement.textContent = entries.length ? 'No matching knowledge found.' : 'No knowledge shared yet.';
    return;
  }
  for (const entry of visible) {
    const article = document.createElement('article');
    const entryTitle = document.createElement('h3');
    entryTitle.textContent = entry.title;
    const date = document.createElement('small');
    date.textContent = `Updated ${new Date(entry.updatedAt).toLocaleString()}`;
    const body = document.createElement('p');
    body.className = 'entry-content';
    body.textContent = entry.content;
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => {
      editingId = entry.id;
      title.value = entry.title;
      content.value = entry.content;
      heading.textContent = 'Edit knowledge';
      cancel.hidden = false;
      message.textContent = '';
      title.focus();
    });
    article.append(entryTitle, date, body, edit);
    entriesElement.append(article);
  }
}

async function loadEntries() {
  const response = await fetch('/api/knowledge');
  if (!response.ok) throw new Error('Could not load knowledge. Please try again.');
  entries = await response.json();
  render();
}

editor.addEventListener('submit', async event => {
  event.preventDefault();
  message.textContent = 'Saving…';
  const submit = editor.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const response = await fetch(editingId ? `/api/knowledge/${editingId}` : '/api/knowledge', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token.value },
      body: JSON.stringify({ title: title.value, content: content.value })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not save knowledge.');
    resetEditor();
    message.textContent = 'Knowledge saved.';
    await loadEntries();
  } catch (error) {
    message.textContent = error.message || 'Could not connect to the server.';
  } finally {
    submit.disabled = false;
  }
});

cancel.addEventListener('click', resetEditor);
search.addEventListener('input', render);
loadEntries().catch(error => { message.textContent = error.message; });
