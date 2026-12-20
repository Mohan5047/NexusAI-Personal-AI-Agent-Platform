import { BookOpen, Code2, Search, Sparkles, Zap } from 'lucide-react';
import type { AgentProfile } from '../../types';

interface AgentIconProps {
  name: AgentProfile['iconName'];
  className?: string;
}

export function AgentIcon({ name, className = 'h-5 w-5' }: AgentIconProps) {
  switch (name) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'zap':
      return <Zap className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
