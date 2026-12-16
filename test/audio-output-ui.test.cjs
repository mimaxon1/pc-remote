const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function audioUi() {
  const html = fs.readFileSync(path.join(__dirname, "../web/index.html"), "utf8");
  const start = html.indexOf("      function populateAudioDeviceSelect(");
  const end = html.indexOf("      async function fetchLogs(", start);
  assert.ok(start >= 0 && end > start);

  const select = {
    value: "", disabled: true, options: [],
    appendChild(option) {
      this.options.push(option);
      if (this.options.length === 1) this.value = option.value;
    },
    set innerHTML(_) { this.options = []; this.value = ""; },
  };
  const button = { disabled: true };
  const status = { textContent: "" };
  const requests = [];
  const nodes = {
    audioDeviceSelect: select,
    audioDeviceSwitch: button,
    audioDeviceStatus: status,
    audioOutputPill: { textContent: "" },
  };
  const context = {
    $: (id) => nodes[id],
    t: (key) => key,
    document: { createElement: () => ({}) },
    toast: () => {},
    markApiUnavailable: async () => {},
    apiPost: async (route, body) => {
      requests.push({ route, device: body.device_id });
      return context.response;
    },
  };
  vm.runInNewContext("let lastAudioDevicesData;\n" + html.slice(start, end), context);
  return { context, select, button, status, requests };
}

function outputs(ids, active) {
  return {
    active_output_device: { id: active, name: active },
    devices: ids.map((id) => ({ id, name: id, is_default: id === active })),
  };
}

test("single system output is shown read-only, with no switch request", async () => {
  const { context, select, button, status, requests } = audioUi();
  for (const ids of [["default"], ["default", "default"]]) {
    context.renderAudioDevicesState(outputs(ids, "default"));
    assert.equal(select.disabled && button.disabled, true);
    assert.equal(status.textContent, "audioDeviceReadOnly");
    await context.setOutputDevice();
  }
  context.renderAudioDevicesState(outputs([], ""));
  assert.equal(status.textContent, "audioDevicesNone");
  await context.setOutputDevice();
  assert.deepEqual(requests, []);
});

test("future real choices can switch; stale selections fall back to the current output", async () => {
  const { context, select, button, status, requests } = audioUi();
  context.renderAudioDevicesState(outputs(["default", "old"], "default"));
  select.value = "old";
  context.renderAudioDevicesState(outputs(["default", "headset"], "default"));
  assert.equal(button.disabled, false);
  assert.equal(select.value, "default");

  await context.setOutputDevice();
  assert.deepEqual(requests, []);

  select.value = "headset";
  context.response = { status: 200, ok: true, json: async () => outputs(["default", "headset"], "headset") };
  await context.setOutputDevice();
  assert.deepEqual(requests, [{ route: "/audio/device", device: "headset" }]);
  assert.equal(status.textContent, "outputSwitchedTo");

  context.response = { status: 500, ok: false };
  await context.fetchAudioDevices();
  assert.equal(select.disabled && button.disabled, true);
  assert.equal(status.textContent, "audioDevicesLoadFailed");
});
