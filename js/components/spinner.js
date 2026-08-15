export function renderSpinner() {
  return `
    <div class="spinner-overlay">
      <div class="spinner"></div>
    </div>
  `;
}

export function hideSpinner() {
  document.querySelectorAll('.spinner-overlay').forEach((spinner) => {
    spinner.remove();
  });
}
