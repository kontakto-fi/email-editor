// Shared by the security harness pages: counts clicks on the host's own
// button, which sits outside the email, so specs can prove that a planted
// full-screen element inside an Html block does not swallow them.
export function installHostBar() {
  const w = window as unknown as { __hostClicks: number };
  w.__hostClicks = 0;
  document.getElementById('ee-host-button')?.addEventListener('click', () => {
    w.__hostClicks += 1;
  });
}
