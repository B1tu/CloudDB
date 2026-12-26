import java.io.*;
import java.sql.*;

class TenantCheck {
    public static void main(String[] args) throws Exception {
        Class.forName("org.postgresql.Driver");
        if (args.length == 0) return;
        String secret = new BufferedReader(new InputStreamReader(System.in)).readLine();
        String url = "jdbc:postgresql://localhost:" + Integer.parseInt(args[0]) + "/" + args[1]
                + "?connectTimeout=5&socketTimeout=10";
        String actual = "OK";
        try (Connection c = DriverManager.getConnection(url, args[2], secret)) {
            if (!args[3].equals("OK")) throw new IllegalStateException("Unexpected access");
            try (Statement st = c.createStatement();
                 ResultSet rs = st.executeQuery("SELECT current_database(), current_user")) {
                if (!rs.next() || !args[1].equals(rs.getString(1)) || !args[2].equals(rs.getString(2)))
                    throw new IllegalStateException("Incorrect database or role");
            }
        } catch (SQLException e) {
            actual = e.getSQLState();
        }
        if (!args[3].equals(actual)) throw new IllegalStateException("Unexpected SQLSTATE " + actual);
        System.out.println("PASS JDBC " + args[1] + " " + actual);
    }
}
