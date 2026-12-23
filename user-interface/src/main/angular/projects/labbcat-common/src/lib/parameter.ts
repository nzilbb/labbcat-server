export interface Parameter {
    name: string; // The parameter's name.
    label: string; // A label that might be presented to a user.
    hint: string; // A text hint that might be displayed to a user.
    type: string; // The type of the parameter.
    value: string; // The value (or default value) of the parameter.
    required: boolean; // Whether the parameter is required (true) or optional (false).
    possibleValues: string[]; // A list of possible values for 'value', if it's a closed set
}
