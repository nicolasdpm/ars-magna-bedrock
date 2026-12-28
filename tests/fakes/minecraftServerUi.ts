/** Minimal stand-in for `@minecraft/server-ui`; tests spy on `show` to answer the forms. */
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
  show(): Promise<{ canceled: boolean; selection?: number }> {
    return Promise.resolve({ canceled: true });
  }
}

export class ModalFormData {
  title(): this {
    return this;
  }
  dropdown(): this {
    return this;
  }
  textField(): this {
    return this;
  }
  toggle(_label: string, _options?: { readonly defaultValue?: boolean }): this {
    return this;
  }
  slider(): this {
    return this;
  }
  show(): Promise<{ canceled: boolean; formValues?: (string | number | boolean)[] }> {
    return Promise.resolve({ canceled: true });
  }
}

export const FormCancelationReason = { UserBusy: 'UserBusy', UserClosed: 'UserClosed' } as const;
