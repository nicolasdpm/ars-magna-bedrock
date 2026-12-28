export class ActionFormData {
  title(): this {
    return this;
  }
  body(): this {
    return this;
  }
  button(): this {
    return this;
  }
  show(): Promise<{ canceled: boolean }> {
    return Promise.resolve({ canceled: true });
  }
}
