declare module 'aes-js' {
  const aesjs: {
    Counter: new (initialValue: number) => unknown;
    ModeOfOperation: {
      ctr: new (
        key: Uint8Array,
        counter: unknown,
      ) => {
        encrypt(data: Uint8Array): Uint8Array;
        decrypt(data: Uint8Array): Uint8Array;
      };
    };
    utils: {
      hex: {
        fromBytes(bytes: Uint8Array): string;
        toBytes(value: string): Uint8Array;
      };
      utf8: {
        toBytes(value: string): Uint8Array;
        fromBytes(bytes: Uint8Array): string;
      };
    };
  };
  export default aesjs;
}
