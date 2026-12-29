export const NodeState = {
  ERROR: -1,
  CREATING: 0,
  SUSPENDED: 1,
  IDLE: 2,
  RUNNING: 3,
};

type Handler = (...args: unknown[]) => void;

export class FakeSignals {
  handlers = new Map<string, Handler[]>();
  connect(signal: string, handler: Handler) {
    this.handlers.set(signal, [...(this.handlers.get(signal) ?? []), handler]);
    return 0;
  }
  disconnect() {}
  emit(signal: string, ...args: unknown[]) {
    for (const handler of this.handlers.get(signal) ?? [])
      handler(this, ...args);
  }
}

export class FakeNode extends FakeSignals {
  constructor(
    public id: number,
    public volume = 1,
    public mute = false,
    public state = NodeState.CREATING,
  ) {
    super();
  }
  targetSerial: number | null = null;
  targetEndpoint: unknown = null;
  isDefault = false;
  set_volume(volume: number) {
    this.volume = volume;
  }
  set_mute(mute: boolean) {
    this.mute = mute;
  }
  set_target_serial(serial: number) {
    this.targetSerial = serial;
  }
  set_target_endpoint(endpoint: unknown) {
    this.targetEndpoint = endpoint;
  }
  set_is_default(isDefault: boolean) {
    this.isDefault = isDefault;
  }
}

class FakeAudio extends FakeSignals {
  streams: FakeNode[] = [];
  speakers: FakeNode[] = [];
  defaultSpeaker = new FakeNode(0);
}

export const fakeAudio = new FakeAudio();
export const fakeWireplumber = Object.assign(new FakeSignals(), {
  audio: fakeAudio,
});

export default {
  NodeState,
  get_default: () => fakeWireplumber,
};
