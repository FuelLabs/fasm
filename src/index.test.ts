import { describe, it, expect } from 'bun:test';
import type { CompileResult } from './index';
import { compile } from './index';

describe('compile', () => {
  it('should compile the FASM example code without errors', () => {
    const fasmCode = `
# FASM example
# A loop which adds 1 5 times then logs values and returns one

reg.max = movi 5

.loop
reg.index = addi reg.index 1
jnei reg.index reg.max .loop.rel

# Log and return
logd reg.index error.my_error data.my_data.start data.my_data.len
ret reg.one

my_data: 0xabcdef
second_data: 0x0011223344
    `;

    let result: CompileResult | undefined;
    expect(() => {
      result = compile(fasmCode);
    }).not.toThrow();

    // Basic assertions on the result
    expect(result).toBeDefined();

    // Add a check to satisfy the type checker before accessing properties
    if (!result) {
      throw new Error('Compile function returned undefined unexpectedly');
    }

    expect(result.bytecode).toBeDefined();
    expect(result.bytecode.length).toBeGreaterThan(0);
    expect(result.instructions).toBeDefined();
    expect(result.program).toBeDefined();
    expect(result.program.length).toBeGreaterThan(0);
    expect(result.labels).toBeDefined();
    expect(result.labels['loop']).toBeDefined();
    expect(result.data).toBeDefined();
    expect(result.data['my_data']).toBeDefined();
    expect(result.data['my_data']?.value).toBe('0xabcdef');
    expect(result.data['second_data']).toBeDefined();
    expect(result.data['second_data']?.value).toBe('0x0011223344');
    expect(result.registers).toBeDefined();
    expect(result.registers['max']).toBeDefined(); // Custom register
    expect(result.registers['index']).toBeDefined(); // Custom register
    expect(result.registers['one']).toBe(0x01); // Reserved register
  });

  it('should compile the NFT sale predicate', () => {
  const fasmCode = `# NFT Sale Predicate in Assembly
# Either the owner is present in the transaction (cancel) or someone has provided the right input to buy (sale)
# (i.e. the amount of ETH they want sent to their address)
# The output hash is the computed hash of output data (type::coin, owner, asset_id, amount)

# Set new pointer at fresh data and extend call frame 32 bytes for computed hash
reg.computed_hash = move reg.sp
cfei 32

# Setup helper registers
reg.imm32 = movi 32
reg.input_index = movi 0 # this should come from predicate data
reg.output_index = movi 0 # this should come from predicate data
reg.output_length = movi 64 # the known output length

# CANCEL: Check if the transaction contains the owner, if it does, success
reg.input_owner = gtf reg.input_index gtf.input_coin_owner
reg.owner_data_start = addi reg.is data.owner.start
reg.is_owner = meq reg.owner_data_start reg.input_owner reg.imm32
jnzi reg.is_output_hash .success

# BUY: Compute the output hash at the selected UTXO
reg.output_start = gtf reg.output_index gtf.script_output_at_index
s256 reg.computed_hash reg.output_start reg.output_length

# Compare the designed output_hash == computed_hash
reg.output_data_start = addi reg.is data.output_hash.start
reg.is_output_hash = meq reg.computed_hash reg.output_data_start reg.imm32
jnzi reg.is_output_hash .success

# If neither of the two jumps are met, then fail.
ret reg.zero

.success
ret reg.one

output_hash: 0x0000000000000000000000000000000000000000000000000000000000000000
owner: 0x0000000000000000000000000000000000000000000000000000000000000000`;

    let result: CompileResult | undefined;
    expect(() => {
    result = compile(fasmCode);
    }).not.toThrow();

    expect(result).toBeDefined();
    if (!result) {
    throw new Error('Compile function returned undefined unexpectedly');
    }

    console.log(result);

    expect(result.bytecode).toBeDefined();
    expect(result.bytecode.length).toBeGreaterThan(0);
    expect(result.instructions).toBeDefined();
    expect(result.program).toBeDefined();
  });

  it('should compile a simple move and return instruction', () => {
    const fasmCode = `
reg.nick = move reg.sp
ret reg.one
`;
    let result: CompileResult | undefined;
    expect(() => {
      result = compile(fasmCode);
    }).not.toThrow();

    expect(result).toBeDefined();
    if (!result) {
      throw new Error('Compile function returned undefined unexpectedly');
    }

    expect(result.bytecode).toBeDefined();
    expect(result.bytecode.length).toBeGreaterThan(0);
    expect(result.instructions).toBeDefined();
    expect(result.program).toBeDefined();
    expect(result.program.length).toBe(2);
    expect(result.labels).toEqual({}); // No labels
    expect(result.data).toEqual({}); // No data
    expect(Object.keys(result.registers).length).toEqual(17); // Only the used reserved register
  });
});
