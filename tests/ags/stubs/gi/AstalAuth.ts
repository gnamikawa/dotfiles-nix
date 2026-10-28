export const fakePam = {
  attempts: [] as string[],
  pending: [] as Array<(accepted: boolean) => void>,
};

export default {
  Pam: {
    authenticate(
      secret: string,
      callback: (source: unknown, task: { accepted: boolean }) => void,
    ) {
      fakePam.attempts.push(secret);
      fakePam.pending.push((accepted) => callback(null, { accepted }));
    },
    authenticate_finish(task: { accepted: boolean }) {
      if (!task.accepted) throw new Error("wrong password");
    },
  },
};
