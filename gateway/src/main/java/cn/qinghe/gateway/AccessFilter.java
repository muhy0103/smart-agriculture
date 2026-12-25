package cn.qinghe.gateway;

import feign.FeignException;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class AccessFilter extends OncePerRequestFilter {
    private final SessionClient users;

    public AccessFilter(SessionClient users) {
        this.users = users;
    }

    static boolean allowed(String role, String method, String path) {
        if ("ADMIN".equals(role)) return true;
        if (path.startsWith("/api/users")) return false;
        if ("GET".equals(method) || path.equals("/api/auth/logout")) return true;
        if (!"OPERATOR".equals(role)) return false;
        return switch (method) {
            case "POST" -> path.equals("/api/readings") || path.equals("/api/plantings");
            case "PATCH" -> path.matches("/api/alerts/[0-9]+/resolve");
            case "PUT" -> path.matches("/api/devices/[0-9]+/state");
            default -> false;
        };
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        String path = request.getRequestURI();
        String method = request.getMethod();
        if (path.contains("%") || path.contains(";") || path.contains("..") || path.contains("//")) {
            response.sendError(400);
            return;
        }
        if (!path.startsWith("/api/") || ("POST".equals(method) &&
                (path.equals("/api/auth/login") || path.equals("/api/auth/register")))) {
            chain.doFilter(request, response);
            return;
        }
        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            response.sendError(401);
            return;
        }
        SessionClient.Actor actor;
        try {
            actor = users.verify(authorization);
        } catch (FeignException e) {
            response.sendError(e.status() == 401 ? 401 : 503);
            return;
        }
        if (!allowed(actor.role(), method, path)) {
            response.sendError(403);
            return;
        }
        // 操作人由已认证的会话决定，覆盖客户端自行传入的同名请求头。
        chain.doFilter(new HttpServletRequestWrapper(request) {
            @Override public String getHeader(String name) {
                return "X-Actor".equalsIgnoreCase(name) ? actor.username() : super.getHeader(name);
            }
            @Override public Enumeration<String> getHeaders(String name) {
                return "X-Actor".equalsIgnoreCase(name) ? Collections.enumeration(List.of(actor.username())) : super.getHeaders(name);
            }
            @Override public Enumeration<String> getHeaderNames() {
                var names = Collections.list(super.getHeaderNames());
                names.removeIf("X-Actor"::equalsIgnoreCase);
                names.add("X-Actor");
                return Collections.enumeration(names);
            }
        }, response);
    }
}
