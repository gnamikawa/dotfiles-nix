export const NodeState = {
  ERROR: 0,
  CREATING: 1,
  SUSPENDED: 2,
  IDLE: 3,
  RUNNING: 4,
};

export const fakeAudio = {
  streams: [] as unknown[],
  speakers: [] as unknown[],
  connect: () => 0,
  disconnect: () => {},
};

export default {
  NodeState,
  get_default: () => ({ audio: fakeAudio }),
};
