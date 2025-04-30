import { InstructionSet } from "@fuel-ts/program";
import * as asm from '@fuels/vm-asm';

export class CodeLineString extends String {
    line_number: number; // Add custom property declaration

    constructor(value: any, line_number: any) {
        super(value); // Initialize the base String with the provided value
        this.line_number = line_number; // Add custom property
    }
}

export const gtf: Record<string, number> = {
    "type": 1,
    "script_gas_limit": 2,
    "script_script_length": 3,
    "script_script_data_length": 4,
    "script_inputs_count": 5,
    "script_outputs_count": 6,
    "script_witnesses_count": 7,
    "script_script": 9,
    "script_script_data": 10,
    "script_input_at_index": 11,
    "script_output_at_index": 12,
    "script_witness_at_index": 13,
    "tx_length": 14,
    "create_bytecode_witness_index": 257,
    "create_storage_slots_count": 258,
    "create_inputs_count": 259,
    "create_outputs_count": 260,
    "create_witnesses_count": 261,
    "create_salt": 262,
    "create_storage_slot_at_index": 263,
    "create_input_at_index": 264,
    "create_output_at_index": 265,
    "create_witness_at_index": 266,
    "input_type": 512,
    "input_coin_tx_id": 513,
    "input_coin_output_index": 514,
    "input_coin_owner": 515,
    "input_coin_amount": 516,
    "input_coin_asset_id": 517,
    "input_coin_witness_index": 519,
    "input_coin_predicate_length": 521,
    "input_coin_predicate_data_length": 522,
    "input_coin_predicate": 523,
    "input_coin_predicate_data": 524,
    "input_coin_predicate_gas_used": 525,
    "input_contract_contract_id": 549,
    "input_message_sender": 576,
    "input_message_recipient": 577,
    "input_message_amount": 578,
    "input_message_nonce": 579,
    "input_message_witness_index": 580,
    "input_message_data_length": 581,
    "input_message_predicate_length": 582,
    "input_message_predicate_data_length": 583,
    "input_message_data": 584,
    "input_message_predicate": 585,
    "input_message_predicate_data": 586,
    "input_message_predicate_gas_used": 587,
    "output_type": 768,
    "output_coin_to": 769,
    "output_coin_amount": 770,
    "output_coin_asset_id": 771,
    "output_contract_input_index": 772,
    "output_contract_balance_root": 773,
    "output_contract_state_root": 774,
    "output_contract_created_contract_id": 775,
    "output_contract_created_state_root": 776,
    "witness_data_length": 1024,
    "witness_data": 1025,
    "policy_types": 1280,
    "policy_tip": 1281,
    "policy_witness_limit": 1282,
    "policy_maturity": 1283,
    "policy_max_fee": 1284
};

export const gm: Record<string, number> = {
    "is_caller_external": 1,
    "get_caller": 2,
    "get_verifying_predicate": 3,
    "get_chain_id": 4,
    "tx_start": 5,
    "base_asset_id": 6
};

export const reserved_registers: Record<string, number> = {
    "zero": 0x00,
    "one": 0x01,
    "of": 0x02,
    "pc": 0x03,
    "ssp": 0x04,
    "sp": 0x05,
    "fp": 0x06,
    "hp": 0x07,
    "err": 0x08,
    "ggas": 0x09,
    "cgas": 0x0A,
    "bal": 0x0B,
    "is": 0x0C,
    "ret": 0x0D,
    "retl": 0x0E,
    "flag": 0x0F,
};

export type ProgramEntry = {
    instruction: string;
    args: (number | string)[];
};

export type DataEntry = {
    index: number;
    value: string;
    start: number;
    end: number;
    len: number;
};

export type CompileResult = {
    instructions: InstructionSet;
    program: ProgramEntry[];
    labels: Record<string, number>;
    errors: Record<string, number>;
    data: Record<string, DataEntry>;
    registers: Record<string, number>;
    bytecode: string;
};

export function compile(input: string = ""): CompileResult {
    let instructions = new InstructionSet();
    let labels: Record<string, number> = {};
    let data: Record<string, DataEntry> = {};
    let errors: Record<string, number> = {};
    let num_labels = 0;
    let data_last_position = 0;
    let data_bytes = "";
    let program: ProgramEntry[] = [];
    let fresh_register_index = 16;
    let registers: Record<string, number> = { ...reserved_registers };
    let fresh_error_index = 0;

    // Prepare lines of code.
    let lines: CodeLineString[] = input.split("\n").map((line, index) => {
        return new CodeLineString(line, index + 1);
    });

    // Remove comments.
    lines = lines.map(line => {
        const trimmed = (line.split("#")[0] || "").trim();
        return new CodeLineString(trimmed, line.line_number);
    });

    // Remove empty lines.
    lines = lines.filter(line => line.trim().length > 0);

    // Ensure everything is in ascii characters.
    lines.map(line => {
        if (!(/^[\x00-\x7F]*$/.test(line.toString()))) {
            throw new Error(`Invalid non ASCII character: ${line.trim()} on line ${line.line_number}`);
        }
    });

    // Parse equations.
    lines = lines.map((line) => {
        if (line.includes("=")) {
            const [assigner, value] = line.split("=");
            const trimmedAssigner = (assigner || "").trim();
            const values = (value || "").trim().split(' ');

            if (values.length === 0) {
                throw new Error(`Invalid equation: ${line.trim()} on line ${line.line_number}`);
            }

            return new CodeLineString(`${values[0]} ${trimmedAssigner} ${values.slice(1).join(' ')}`, line.line_number);
        }

        return line;
    });

    // Parse data.
    lines = lines.filter((line, index) => {
        if (line.includes(":")) {
            const [key, value] = line.split(":");
            const trimmedValue = (value || "").trim();
            const trimmedKey = (key || "").trim();

            if (!trimmedValue.startsWith("0x") || trimmedValue.length - 2 <= 0) {
                throw new Error(`Invalid data value: ${trimmedValue} on line ${line.line_number}`);
            }

            data[trimmedKey] = {
                index: index,
                value: trimmedValue,
                start: index,
                end: index,
                len: (trimmedValue.length - 2) / 2,
            };
            return false;
        }
        return true;
    });

    // Remove labels.
    lines = lines.filter((line, index)=> {
        if (line.trim().startsWith(".")) {
            labels[line.trim().slice(1)] = index - num_labels;
            num_labels += 1;
            return false;
        }

        return true;
    });

    // Adjust data start/end positions based upon program length.
    Object.keys(data)
    .sort((a, b) => data[a]!.index - data[b]!.index)
    .map((key) => {
        const entry = data[key]!;
        entry.start = (data_last_position || lines.length * 4);
        entry.end = entry.start + entry.len;
        data_last_position = entry.end;
        data_bytes = (data_bytes || "") + entry.value.slice(2);
    });

    // Parse instructions.
    lines.forEach((line, index) => {
        if (line.includes(" ")) {
            let [instruction, ..._args] = line.split(/\s+/);
            let trimmedInstruction = (instruction || "").trim();

            // Fix the move instruction.
            if (trimmedInstruction === "move") {
                trimmedInstruction = "move_";
            }

            // If instruction doesn't exist in ASM.
            if ((asm as Record<string, any>)[trimmedInstruction] === undefined) {
                throw new Error(`Invalid instruction: ${trimmedInstruction} on line ${line.line_number}`);
            }

            // Invalid number of arguments.
            const asmInstruction = (asm as Record<string, any>)[trimmedInstruction];
            if (asmInstruction.length !== _args.length) {
                throw new Error(`Invalid number of arguments: ${trimmedInstruction} should be ${asmInstruction.length} got ${_args.length} on line ${line.line_number}`);
            }

            const args = _args.map((value) => {
                if (value.trim().startsWith(".")) {
                    const [_, label, property] = value.split(".");
                    const trimmedLabel = (label || "").trim();

                    if (labels[trimmedLabel] === undefined) {
                        throw new Error(`Invalid label: ${trimmedLabel} on line ${line.line_number}`);
                    }

                    if (property === "rel") {
                        return index - labels[trimmedLabel];
                    }

                    return labels[trimmedLabel];
                } else if (value.trim().startsWith("data.")) {
                    const [_, data_label, property] = value.split(".");
                    const trimmedDataLabel = (data_label || "").trim();
                    const trimmedProperty = (property || "").trim();

                    if (trimmedDataLabel === "len") {
                        return data_bytes.length / 2;
                    }

                    const dataEntry = data[trimmedDataLabel];
                    if (dataEntry === undefined) {
                        throw new Error(`Invalid data label: ${trimmedDataLabel} on line ${line.line_number}`);
                    }

                    if (dataEntry[trimmedProperty as keyof DataEntry] === undefined) {
                        throw new Error(`Invalid data property: ${trimmedDataLabel}.${trimmedProperty} on line ${line.line_number}`);
                    }

                    return dataEntry[trimmedProperty as keyof DataEntry];
                } else if (value.trim().startsWith("error.")) {
                    const [_, errorName] = value.split(".");
                    const trimmedErrorName = (errorName || "").trim();

                    if (!errors[trimmedErrorName] && errors[trimmedErrorName] !== 0) {
                        errors[trimmedErrorName] = fresh_error_index;
                        fresh_error_index += 1;
                    }

                    return errors[trimmedErrorName];
                } else if (value.trim().startsWith("gm.")) {
                    const [_, property] = value.split(".");
                    const trimmedProperty = (property || "").trim();

                    if (gm[trimmedProperty as keyof typeof gm] === undefined) {
                        throw new Error(`Invalid gm property: ${trimmedProperty} on line ${line.line_number}`);
                    }

                    return gm[trimmedProperty as keyof typeof gm];
                } else if (value.trim().startsWith("gtf.")) {
                    const [_, property] = value.split(".");
                    const trimmedProperty = (property || "").trim();

                    if (gtf[trimmedProperty as keyof typeof gtf] === undefined) {
                        throw new Error(`Invalid gtf property: ${trimmedProperty} on line ${line.line_number}`);
                    }

                    return gtf[trimmedProperty as keyof typeof gtf];
                } else if (value.trim().startsWith("reg.")) {
                    const [_, register] = value.split(".");
                    const trimmedRegister = (register || "").trim();

                    if (!registers[trimmedRegister] && registers[trimmedRegister] !== 0) {
                        registers[trimmedRegister] = fresh_register_index;
                        fresh_register_index += 1;
                    }

                    return registers[trimmedRegister];
                } else if (!isNaN(parseInt(value.trim()))) {
                    try {
                        parseInt(value.trim());
                    } catch (e) {
                        throw new Error(`Invalid numerical value: ${value.trim()} on line ${line.line_number}`);
                    }

                    if (parseInt(value.trim()) > 0xFFFFFFFFFFFFFFFF) {
                        throw new Error(`Invalid numerical value, must be less than 64 bits: ${value.trim()} on line ${line.line_number}`);
                    }

                    return parseInt(value.trim());
                } else {
                    throw new Error(`Invalid argument: ${value.trim()} on line ${line.line_number}`);
                }
            });

            const filteredArgs = args.filter((arg): arg is number | string => arg !== undefined);

            instructions.push(asmInstruction(...filteredArgs));
            program.push({ instruction: trimmedInstruction, args: filteredArgs });
        }
    });

    return {
        instructions,
        program: program,
        labels,
        errors,
        data,
        registers,
        bytecode: instructions.toHex() + data_bytes,
    };
}
