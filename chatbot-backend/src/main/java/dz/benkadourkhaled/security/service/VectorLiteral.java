package dz.benkadourkhaled.security.service;

public final class VectorLiteral {

    private VectorLiteral() {
    }

    public static String of(float[] vector) {
        if (vector == null || vector.length == 0) {
            throw new IllegalArgumentException("Empty embedding vector");
        }
        StringBuilder builder = new StringBuilder(vector.length * 12 + 2);
        builder.append('[');
        for (int i = 0; i < vector.length; i++) {
            if (i > 0) builder.append(',');
            builder.append(vector[i]);
        }
        builder.append(']');
        return builder.toString();
    }
}
