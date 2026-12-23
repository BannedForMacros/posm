export default function Checkbox({ className = '', ...props }) {
    return (
        <input
            {...props}
            type="checkbox"
            className={
                'rounded border-gray-300 text-marca-600 shadow-sm focus:ring-marca-500 ' +
                className
            }
        />
    );
}
