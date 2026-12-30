const dialog = document.querySelector('dialog');
const large = dialog.querySelector('img');
dialog.querySelector('button').addEventListener('click', () => dialog.close());
for (const button of document.querySelectorAll('.zoom')) {
  button.addEventListener('click', () => {
    const image = button.querySelector('img');
    large.src = image.src;
    large.alt = image.alt;
    dialog.showModal();
    dialog.scrollTo(0, 0);
  });
}
