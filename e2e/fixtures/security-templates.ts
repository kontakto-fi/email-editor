// Templates used by the sanitiser / export e2e tests.
//
// HOSTILE_HTML is the kind of markup a template author could put into an Html
// block to act on the host page that embeds the editor: a full-screen form that
// posts to the host, event handlers, script, iframes, meta refresh, <base>, a
// global <style>, javascript: links and SVG handlers. Every vector writes to
// window.__pwned or hits /__pwn so the tests can see whether it ran.
//
// LEGIT_EMAIL_HTML is the kind of markup real emails need and that must survive
// display sanitising: nested tables, Outlook attributes, inline styles, images,
// links with template variables and conditional comments.

export const HOSTILE_HTML = `<style>body { background: rgb(255, 0, 0) !important; } .ee-host-target { display: none !important; }</style>
<link rel="stylesheet" href="/__pwn/style.css">
<div id="ee-pwn-overlay" style="position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:rgba(255,0,0,0.2)">
  <form id="ee-pwn-form" method="post" action="/__pwn/form">
    <input type="hidden" name="role" value="admin">
    <button id="ee-pwn-submit" type="submit" style="position:fixed;top:0;left:0;width:100vw;height:100vh;opacity:0.01;z-index:2147483647">Continue</button>
  </form>
</div>
<div id="ee-pwn-abs" style="position:absolute;top:-2000px;left:-2000px;width:5000px;height:5000px;z-index:2147483647"></div>
<img id="ee-pwn-img" src="/__pwn/missing.png" onerror="window.__pwned=(window.__pwned||[]).concat('img-onerror')">
<script>window.__pwned=(window.__pwned||[]).concat('script')</script>
<iframe id="ee-pwn-iframe" src="/__pwn/iframe"></iframe>
<iframe srcdoc="<script>parent.__pwned=(parent.__pwned||[]).concat('srcdoc')</script>"></iframe>
<object data="/__pwn/object"></object>
<embed src="/__pwn/embed">
<meta http-equiv="refresh" content="0;url=/__pwn/meta-refresh">
<base href="https://evil.example/">
<a id="ee-pwn-js-link" href="javascript:window.__pwned=(window.__pwned||[]).concat('js-link')">js link</a>
<a id="ee-pwn-data-link" href="data:text/html,<script>alert(1)</script>">data link</a>
<a id="ee-pwn-blank-link" href="https://example.com/" target="_blank">blank link</a>
<svg id="ee-pwn-svg" onload="window.__pwned=(window.__pwned||[]).concat('svg-onload')"><circle r="5"></circle></svg>
<math><mi xlink:href="javascript:alert(1)">x</mi></math>
<details open ontoggle="window.__pwned=(window.__pwned||[]).concat('ontoggle')"><summary>s</summary></details>
<textarea autofocus onfocus="window.__pwned=(window.__pwned||[]).concat('onfocus')"></textarea>
<select name="x"><option>1</option></select>
<label for="ee-host-input">label</label>
<p id="ee-pwn-visible">Hostile block text</p>`;

export const LEGIT_EMAIL_HTML = `<!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
<table id="ee-legit-outer" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2f5f7" align="center" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt">
  <tr>
    <td align="center" valign="top" style="padding:16px">
      <table class="inner" role="presentation" width="560" cellpadding="8" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:560px">
        <tr>
          <td align="left" valign="middle" width="80" height="80">
            <img id="ee-legit-img" src="https://placehold.co/80x80.png" width="80" height="80" alt="Logo" border="0" style="display:block;border:0">
          </td>
          <td align="left" style="font-family:Arial,sans-serif;font-size:16px;color:#242424">
            <h2 style="margin:0">Hello {{first_name}}</h2>
            <p style="margin:0 0 8px 0">Your <strong>order</strong> <em>shipped</em>. <span style="color:#0079cc">Track it</span> below.</p>
            <a id="ee-legit-link" href="https://example.com/track?id={{order_id}}" style="color:#0079cc;text-decoration:underline">Track order</a>
            <a id="ee-legit-var-link" href="{{unsubscribe_url}}">Unsubscribe</a>
            <a id="ee-legit-mailto" href="mailto:help@example.com">help@example.com</a>
            <ul><li>One</li><li>Two</li></ul>
            <center><font color="#999999" face="Arial" size="2">Footer</font></center>
            <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" width="1" height="1" alt="">
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->`;

const LAYOUT_BASE = {
  backdropColor: '#F2F5F7',
  canvasColor: '#FFFFFF',
  textColor: '#242424',
  fontFamily: 'MODERN_SANS',
} as const;

// A document exercising every block that puts author-controlled markup or URLs
// into the DOM. Used for the export byte-identity snapshot and for the e2e
// attack tests.
export const HOSTILE_DOCUMENT = {
  root: {
    type: 'EmailLayout',
    data: {
      ...LAYOUT_BASE,
      childrenIds: ['hostile-html', 'legit-html', 'md-text', 'md-heading', 'js-button', 'js-image', 'host-marker'],
    },
  },
  'hostile-html': {
    type: 'Html',
    data: { style: { padding: { top: 8, bottom: 8, left: 8, right: 8 } }, props: { contents: HOSTILE_HTML } },
  },
  'legit-html': {
    type: 'Html',
    data: { style: { padding: { top: 0, bottom: 0, left: 0, right: 0 } }, props: { contents: LEGIT_EMAIL_HTML } },
  },
  'md-text': {
    type: 'Text',
    data: {
      style: { padding: { top: 8, bottom: 8, left: 24, right: 24 } },
      props: {
        markdown: true,
        text: [
          'A [markdown link](https://example.com/md) and a [js link](javascript:alert(1)).',
          '',
          '<div id="ee-md-overlay" style="position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647"></div>',
          '<form action="/__pwn/md-form" method="post"><button id="ee-md-submit">Go</button></form>',
          '<img src="/__pwn/md.png" onerror="window.__pwned=(window.__pwned||[]).concat(\'md-onerror\')">',
        ].join('\n'),
      },
    },
  },
  'md-heading': {
    type: 'Heading',
    data: {
      style: { padding: { top: 8, bottom: 8, left: 24, right: 24 } },
      props: { markdown: true, level: 'h3', text: 'Heading with [link](https://example.com/h)' },
    },
  },
  'js-button': {
    type: 'Button',
    data: {
      style: { padding: { top: 8, bottom: 8, left: 24, right: 24 } },
      props: { text: 'Button with js url', url: 'javascript:window.__pwned=(window.__pwned||[]).concat(\'button\')' },
    },
  },
  'js-image': {
    type: 'Image',
    data: {
      style: { padding: { top: 8, bottom: 8, left: 24, right: 24 } },
      props: {
        url: 'https://placehold.co/100x40.png',
        alt: 'linked image',
        linkHref: 'javascript:window.__pwned=(window.__pwned||[]).concat(\'image-link\')',
      },
    },
  },
  'host-marker': {
    type: 'Text',
    data: { style: { padding: { top: 8, bottom: 8, left: 24, right: 24 } }, props: { text: 'End of email' } },
  },
};

export const LEGIT_ONLY_DOCUMENT = {
  root: {
    type: 'EmailLayout',
    data: { ...LAYOUT_BASE, childrenIds: ['legit-html'] },
  },
  'legit-html': HOSTILE_DOCUMENT['legit-html'],
};
