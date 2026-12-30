"""The script a website loads to show a CRM form.

The form's fields and texts are written into the script each time it is
requested, so a change made in the CRM reaches the website without the
website being edited again.  The form is drawn inside a shadow root, which
keeps the website's CSS and the form's CSS from disturbing each other.
"""

import json

from app.modules.forms.model import LeadForm

_SCRIPT = r"""
(function () {
  var CFG = __CONFIG__;
  var script = document.currentScript ||
    document.querySelector('script[src*="/forms/' + CFG.key + '/embed.js"]');
  var base = script ? script.src.replace(/\/embed\.js.*$/, '') : CFG.fallback;

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var name in attrs || {}) node.setAttribute(name, attrs[name]);
    if (text != null) node.textContent = text;
    return node;
  }

  var CSS =
    ':host{all:initial;display:block;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#101828}' +
    '*{box-sizing:border-box}' +
    '.wrap{background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:24px;max-width:560px}' +
    'h3{margin:0 0 4px;font-size:20px;line-height:28px;font-weight:650}' +
    '.desc{margin:0 0 16px;font-size:14px;line-height:20px;color:#667085;white-space:pre-line}' +
    'label{display:block;margin:0 0 6px;font-size:14px;font-weight:500;color:#344054}' +
    '.req{color:#d92d20;margin-left:2px}' +
    '.row{margin-bottom:14px}' +
    'input,textarea,select{display:block;width:100%;padding:10px 12px;font:inherit;font-size:15px;color:#101828;background:#fff;border:1px solid #d0d5dd;border-radius:9px;outline:none}' +
    'textarea{min-height:104px;resize:vertical}' +
    'input:focus,textarea:focus,select:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 20%,transparent)}' +
    'button{width:100%;padding:11px 16px;font:inherit;font-size:15px;font-weight:600;color:#fff;background:var(--accent);border:0;border-radius:9px;cursor:pointer}' +
    'button:hover{filter:brightness(.95)}button:disabled{opacity:.6;cursor:default}' +
    '.hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
    '.msg{margin-top:12px;font-size:14px;line-height:20px}' +
    '.msg.err{color:#b42318}.msg.ok{color:#067647}' +
    '.done{padding:20px 4px;text-align:center;font-size:16px;line-height:24px;color:#067647;white-space:pre-line}';

  function render(host) {
    if (host.__crmForm) return;
    host.__crmForm = true;

    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.appendChild(el('style', null, CSS));

    var wrap = el('div', { 'class': 'wrap' });
    wrap.style.setProperty('--accent', CFG.accent);
    root.appendChild(wrap);

    if (CFG.title) wrap.appendChild(el('h3', null, CFG.title));
    if (CFG.description) wrap.appendChild(el('p', { 'class': 'desc' }, CFG.description));

    var form = el('form', { novalidate: '' });
    wrap.appendChild(form);

    var inputs = {};

    CFG.fields.forEach(function (field, index) {
      var id = 'crmf-' + CFG.key + '-' + index;
      var row = el('div', { 'class': 'row' });
      var label = el('label', { 'for': id }, field.label);
      if (field.required) label.appendChild(el('span', { 'class': 'req' }, '*'));
      row.appendChild(label);

      var input;
      if (field.type === 'textarea') {
        input = el('textarea', { id: id });
      } else if (field.type === 'select') {
        input = el('select', { id: id });
        input.appendChild(el('option', { value: '' }, field.placeholder || 'Select...'));
        (field.options || []).forEach(function (option) {
          input.appendChild(el('option', { value: option }, option));
        });
      } else {
        input = el('input', { id: id, type: field.type || 'text' });
      }
      if (field.placeholder && field.type !== 'select') input.setAttribute('placeholder', field.placeholder);
      if (field.required) input.setAttribute('required', '');
      row.appendChild(input);
      form.appendChild(row);
      inputs[field.key] = input;
    });

    // Left empty by people; filled in by bots.
    var trap = el('input', { 'class': 'hp', type: 'text', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
    form.appendChild(trap);

    var button = el('button', { type: 'submit' }, CFG.submit);
    form.appendChild(button);

    var message = el('div', { 'class': 'msg', role: 'status' });
    form.appendChild(message);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      message.textContent = '';
      message.className = 'msg';

      var answers = {};
      for (var i = 0; i < CFG.fields.length; i++) {
        var field = CFG.fields[i];
        var value = (inputs[field.key].value || '').trim();
        if (field.required && !value) {
          message.textContent = field.label + ' is required';
          message.className = 'msg err';
          inputs[field.key].focus();
          return;
        }
        answers[field.key] = value;
      }

      var params = new URLSearchParams(window.location.search);
      button.disabled = true;
      button.textContent = 'Sending...';

      fetch(base + '/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: answers,
          hp: trap.value,
          page_url: window.location.href,
          referrer: document.referrer,
          utm_source: params.get('utm_source'),
          utm_medium: params.get('utm_medium'),
          utm_campaign: params.get('utm_campaign'),
          utm_term: params.get('utm_term')
        })
      })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (data) {
            if (!response.ok) throw new Error(data.detail || 'Something went wrong. Please try again.');
            return data;
          });
        })
        .then(function (data) {
          host.dispatchEvent(new CustomEvent('crm-form-submitted', { bubbles: true, composed: true }));
          if (data.redirect_url) { window.location.href = data.redirect_url; return; }
          wrap.removeChild(form);
          wrap.appendChild(el('div', { 'class': 'done' }, data.message || CFG.success));
        })
        .catch(function (error) {
          message.textContent = error.message;
          message.className = 'msg err';
          button.disabled = false;
          button.textContent = CFG.submit;
        });
    });
  }

  function start() {
    var hosts = document.querySelectorAll('[data-crm-form="' + CFG.key + '"]');
    if (!hosts.length && script && script.parentNode) {
      var host = el('div', { 'data-crm-form': CFG.key });
      script.parentNode.insertBefore(host, script);
      hosts = [host];
    }
    Array.prototype.forEach.call(hosts, render);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
"""


def _json(value) -> str:
    # "</" must not appear inside a <script>, and U+2028/9 break JS strings.
    return (
        json.dumps(value, ensure_ascii=False)
        .replace("</", "<\\/")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def build_embed_script(form: LeadForm, fallback_base: str) -> str:
    config = {
        "key": form.public_key,
        "fallback": fallback_base,
        "title": form.title or "",
        "description": form.description or "",
        "fields": form.fields or [],
        "submit": form.submit_label,
        "success": form.success_message,
        "accent": form.accent_color,
    }

    return _SCRIPT.replace("__CONFIG__", _json(config))


def build_page(form: LeadForm, script_url: str) -> str:
    """A bare page that shows only the form, for sharing as a link."""

    from html import escape

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{escape(form.title or form.name)}</title>
<style>body{{margin:0;padding:32px 16px;background:#f5f6f8;display:flex;justify-content:center}}
[data-crm-form]{{width:100%;max-width:560px}}</style>
</head>
<body>
<div data-crm-form="{escape(form.public_key)}"></div>
<script src="{escape(script_url)}"></script>
</body>
</html>"""
