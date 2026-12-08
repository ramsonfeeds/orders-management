import html2canvas from 'html2canvas';

export async function exportElementAsImage(elementId, fileName) {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Export element not found');
  }

  const clone = element.cloneNode(true);
  clone.style.maxHeight = 'none';
  clone.style.height = 'auto';
  clone.style.overflow = 'visible';
  clone.style.width = `${Math.max(element.scrollWidth, element.clientWidth)}px`;
  clone.querySelectorAll('*').forEach((node) => {
    node.style.maxHeight = 'none';
    if (['auto', 'scroll', 'hidden'].includes(getComputedStyle(node).overflowY)) {
      node.style.overflowY = 'visible';
    }
  });

  const tempWrapper = document.createElement('div');
  tempWrapper.style.position = 'fixed';
  tempWrapper.style.left = '-100000px';
  tempWrapper.style.top = '0';
  tempWrapper.style.background = '#ffffff';
  tempWrapper.style.padding = '16px';
  tempWrapper.appendChild(clone);
  document.body.appendChild(tempWrapper);

  try {
    const canvas = await html2canvas(clone, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      width: clone.scrollWidth,
      height: clone.scrollHeight,
      windowWidth: clone.scrollWidth,
      windowHeight: clone.scrollHeight,
    });

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = fileName;
    link.click();
  } finally {
    document.body.removeChild(tempWrapper);
  }
}
